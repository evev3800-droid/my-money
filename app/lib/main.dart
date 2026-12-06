// Мои деньги v2.1 — Android-оболочка.
// Внутри работает то же приложение, что и в браузере (assets/www/index.html).
// Данные хранятся в памяти самого приложения на телефоне.
//
// v2.1: обновление «по воздуху». Оболочка сама проверяет новую версию страницы
// (kUpdateUrl/version.json), по кнопке скачивает её, проверяет контрольную сумму
// и запускает без переустановки APK. Прежняя версия хранится для отката.
// Если новая версия не запустилась за 15 секунд — автоматический откат.
// v2.2: вход по отпечатку пальца (local_auth), PIN-код остаётся запасным.
// v2.2.1: клавиатура не сжимает страницу; её высота передаётся в mmKb(h).
// v2.3: обновления принимаются только с подписью автора (Ed25519).
// v2.4: вибрация-отклик {t:'hap', k:'tap'|'ok'|'warn'}.
// v2.5: автокопии данных (14 дней) и «Отправить копию» через меню «Поделиться».
// v2.6: виджет на главном экране (баланс, месяц, «+» — новая операция).
import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:crypto/crypto.dart';
import 'package:cryptography/cryptography.dart' as cg;
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:home_widget/home_widget.dart';
import 'package:local_auth/local_auth.dart';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';

const String kBaseUrl = 'https://mymoney.app/';
const Color kBg = Color(0xFF121417);

/// Версия самой оболочки (APK).
const String kShellVersion = '2.6.0';

/// Открытый ключ Ed25519: обновление ставится только с подписью закрытым ключом автора
/// (секрет MM_UPDATE_KEY в GitHub). Чужое или повреждённое обновление отклоняется.
const String kUpdatePub = 'uYwQ9y2Mn+02Qwa7iYFzXOPSFvxvadswXWDzLJMqz48=';

/// Откуда брать обновления страницы: папка web/ публичного репозитория my-money.
const String kUpdateUrl =
    'https://raw.githubusercontent.com/evev3800-droid/my-money/main/web/';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const MyMoneyApp());
}

/// Версия страницы из <meta name="mm-version" content="1.11">.
String? htmlVersion(String html) {
  final m = RegExp(r'<meta name="mm-version" content="([0-9.]+)"').firstMatch(html);
  return m?.group(1);
}

/// Сравнение версий вида 1.10.3: >0 если a новее b.
int cmpVer(String a, String b) {
  final x = a.split('.').map((e) => int.tryParse(e) ?? 0).toList();
  final y = b.split('.').map((e) => int.tryParse(e) ?? 0).toList();
  final n = x.length > y.length ? x.length : y.length;
  for (var i = 0; i < n; i++) {
    final p = i < x.length ? x[i] : 0;
    final q = i < y.length ? y[i] : 0;
    if (p != q) return p - q;
  }
  return 0;
}

class MyMoneyApp extends StatelessWidget {
  const MyMoneyApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Мои деньги',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(colorSchemeSeed: Colors.teal, useMaterial3: true),
      home: const WebShell(),
    );
  }
}

class WebShell extends StatefulWidget {
  const WebShell({super.key});

  @override
  State<WebShell> createState() => _WebShellState();
}

class _WebShellState extends State<WebShell> {
  WebViewController? _controller;

  String _curHtml = '';
  String _curV = '0';
  bool _fromCache = false;
  bool _checked = false;
  bool _busy = false;
  Map<String, dynamic>? _pending;
  Timer? _watchdog;
  final LocalAuthentication _auth = LocalAuthentication();
  bool _authBusy = false;
  double _kb = -1;
  String? _wAct;
  bool _booted = false;

  @override
  void initState() {
    super.initState();
    _init();
  }

  @override
  void dispose() {
    _watchdog?.cancel();
    super.dispose();
  }

  // ---------- файлы версий ----------

  Future<Directory> _wwwDir() async {
    final base = await getApplicationSupportDirectory();
    final d = Directory('${base.path}/www');
    if (!await d.exists()) await d.create(recursive: true);
    return d;
  }

  Future<Map<String, dynamic>> _readMeta() async {
    try {
      final f = File('${(await _wwwDir()).path}/meta.json');
      if (await f.exists()) {
        return jsonDecode(await f.readAsString()) as Map<String, dynamic>;
      }
    } catch (_) {}
    return <String, dynamic>{};
  }

  Future<void> _writeMeta(Map<String, dynamic> m) async {
    final f = File('${(await _wwwDir()).path}/meta.json');
    await f.writeAsString(jsonEncode(m));
  }

  Future<String?> _prevVersion() async {
    try {
      final f = File('${(await _wwwDir()).path}/prev.html');
      if (await f.exists()) return htmlVersion(await f.readAsString());
    } catch (_) {}
    return null;
  }

  /// Какую страницу запускать: скачанную (если новее встроенной или закреплена
  /// откатом) или встроенную в APK.
  Future<String> _chooseHtml() async {
    final bundled = await rootBundle.loadString('assets/www/index.html');
    final bv = htmlVersion(bundled) ?? '0';
    try {
      final d = await _wwwDir();
      final f = File('${d.path}/index.html');
      if (await f.exists()) {
        final cached = await f.readAsString();
        final cv = htmlVersion(cached);
        final meta = await _readMeta();
        if (cv != null && (meta['pin'] == true || cmpVer(cv, bv) > 0)) {
          _curV = cv;
          _fromCache = true;
          return cached;
        }
      }
    } catch (_) {}
    _curV = bv;
    _fromCache = false;
    return bundled;
  }

  // ---------- запуск ----------

  Future<void> _init() async {
    final controller = WebViewController();
    await controller.setJavaScriptMode(JavaScriptMode.unrestricted);
    await controller.setBackgroundColor(kBg);
    await controller.addJavaScriptChannel(
      'MMNative',
      onMessageReceived: _onMessage,
    );
    await controller.setNavigationDelegate(
      NavigationDelegate(
        onNavigationRequest: (NavigationRequest request) {
          final url = request.url;
          if (url.startsWith(kBaseUrl) ||
              url.startsWith('about:') ||
              url.startsWith('data:') ||
              url.startsWith('blob:')) {
            return NavigationDecision.navigate;
          }
          return NavigationDecision.prevent;
        },
      ),
    );

    final platform = controller.platform;
    if (platform is AndroidWebViewController) {
      await platform.setOnShowFileSelector(_pickFiles);
    }

    _controller = controller;
    try {
      final u = await HomeWidget.initiallyLaunchedFromHomeWidget();
      if (u != null && u.host == 'add') _wAct = 'add';
      HomeWidget.widgetClicked.listen((u) {
        if (u != null && u.host == 'add') {
          if (_booted) {
            _js('window.mmWidget && mmWidget("add");');
          } else {
            _wAct = 'add';
          }
        }
      });
    } catch (_) {}
    final html = await _chooseHtml();
    final meta = await _readMeta();
    await _load(html, watch: _fromCache && meta['verified'] != true);

    if (!mounted) return;
    setState(() {});
  }

  /// Загружает страницу. Адрес (baseUrl) всегда один и тот же —
  /// поэтому данные (localStorage) сохраняются при смене версии.
  Future<void> _load(String html, {bool watch = false}) async {
    _curHtml = html;
    _curV = htmlVersion(html) ?? _curV;
    _watchdog?.cancel();
    _watchdog = null;
    if (watch) {
      _watchdog = Timer(const Duration(seconds: 15), () => _rollback(auto: true));
    }
    await _controller?.loadHtmlString(html, baseUrl: kBaseUrl);
  }

  Future<void> _js(String code) async {
    try {
      await _controller?.runJavaScript(code);
    } catch (_) {}
  }

  // ---------- обновление ----------

  Future<List<int>> _get(String url) async {
    final client = HttpClient()..connectionTimeout = const Duration(seconds: 10);
    try {
      final req = await client.getUrl(Uri.parse(url));
      final res = await req.close().timeout(const Duration(seconds: 30));
      if (res.statusCode != 200) {
        throw HttpException('HTTP ${res.statusCode}');
      }
      return await res
          .fold<List<int>>(<int>[], (a, b) => a..addAll(b))
          .timeout(const Duration(seconds: 60));
    } finally {
      client.close(force: true);
    }
  }

  Future<void> _check({required bool silent}) async {
    try {
      final t = DateTime.now().millisecondsSinceEpoch;
      final bytes = await _get('${kUpdateUrl}version.json?t=$t');
      final j = jsonDecode(utf8.decode(bytes)) as Map<String, dynamic>;
      final v = j['v']?.toString();
      final minShell = j['min_shell']?.toString();
      final shellOk = minShell == null || cmpVer(kShellVersion, minShell) >= 0;
      if (v != null && shellOk && cmpVer(v, _curV) > 0) {
        _pending = j;
        await _js('window.mmUpd && mmUpd(${jsonEncode(j)});');
      } else if (!silent) {
        await _js('window.mmUpdNone && mmUpdNone(${jsonEncode(_curV)});');
      }
    } catch (_) {
      if (!silent) await _js('window.mmUpdErr && mmUpdErr("net");');
    }
  }

  Future<void> _update() async {
    if (_busy) return;
    _busy = true;
    try {
      if (_pending == null) await _check(silent: true);
      final j = _pending;
      if (j == null) {
        await _js('window.mmUpdNone && mmUpdNone(${jsonEncode(_curV)});');
        return;
      }
      final v = j['v'].toString();
      final file = (j['file'] ?? 'index.html').toString();
      final bytes = await _get('$kUpdateUrl$file?v=$v');
      final want = j['sha256']?.toString().toLowerCase();
      if (want != null && sha256.convert(bytes).toString() != want) {
        throw const FormatException('sha256');
      }
      if (!await _sigOk(bytes, j['sig']?.toString())) {
        throw const FormatException('signature');
      }
      final html = utf8.decode(bytes);
      if (htmlVersion(html) != v) throw const FormatException('version');

      final d = await _wwwDir();
      await File('${d.path}/prev.html').writeAsString(_curHtml);
      await File('${d.path}/index.html').writeAsString(html);
      await _writeMeta(<String, dynamic>{'verified': false, 'pin': false});
      _pending = null;
      _fromCache = true;
      await _load(html, watch: true);
    } catch (_) {
      await _js('window.mmUpdErr && mmUpdErr("net");');
    } finally {
      _busy = false;
    }
  }

  /// Подпись Ed25519 обновления.
  Future<bool> _sigOk(List<int> bytes, String? sigB64) async {
    if (sigB64 == null || sigB64.isEmpty) return false;
    try {
      final pub = cg.SimplePublicKey(base64Decode(kUpdatePub),
          type: cg.KeyPairType.ed25519);
      return await cg.Ed25519().verify(bytes,
          signature: cg.Signature(base64Decode(sigB64), publicKey: pub));
    } catch (_) {
      return false;
    }
  }

  /// Откат: меняет местами текущую и предыдущую версии.
  Future<void> _rollback({bool auto = false}) async {
    try {
      final d = await _wwwDir();
      final prevF = File('${d.path}/prev.html');
      final curF = File('${d.path}/index.html');
      String html;
      if (await prevF.exists()) {
        html = await prevF.readAsString();
        final cur = _curHtml;
        await curF.writeAsString(html);
        if (auto) {
          await prevF.delete();
        } else {
          await prevF.writeAsString(cur);
        }
      } else {
        // нет предыдущей — возвращаемся к встроенной в APK
        if (await curF.exists()) await curF.delete();
        html = await rootBundle.loadString('assets/www/index.html');
      }
      await _writeMeta(<String, dynamic>{'verified': true, 'pin': true});
      _fromCache = true;
      await _load(html);
      if (auto) {
        Future.delayed(const Duration(seconds: 2),
            () => _js('window.mmUpdErr && mmUpdErr("rb");'));
      }
    } catch (_) {}
  }

  Future<void> _onBootOk() async {
    _booted = true;
    if (_wAct != null) {
      final a = _wAct;
      _wAct = null;
      Future.delayed(const Duration(milliseconds: 400),
          () => _js('window.mmWidget && mmWidget(${jsonEncode(a)});'));
    }
    _watchdog?.cancel();
    _watchdog = null;
    if (_fromCache) {
      final meta = await _readMeta();
      if (meta['verified'] != true) {
        meta['verified'] = true;
        await _writeMeta(meta);
      }
    }
    final info = <String, dynamic>{
      'shell': kShellVersion,
      'v': _curV,
      'prev': await _prevVersion(),
      'src': _fromCache ? 'update' : 'app',
    };
    await _js('window.mmShellInfo && mmShellInfo(${jsonEncode(info)});');
    if (!_checked) {
      _checked = true;
      await _check(silent: true);
    }
  }

  // ---------- автокопии ----------

  static final RegExp _snapName = RegExp(r'^auto_\d{4}-\d{2}-\d{2}\.json$');

  Future<Directory> _bkDir() async {
    final base = await getApplicationSupportDirectory();
    final d = Directory('${base.path}/backups');
    if (!await d.exists()) await d.create(recursive: true);
    return d;
  }

  Future<void> _snapSave(String name, String data) async {
    if (!_snapName.hasMatch(name) || data.length < 20) return;
    try {
      final d = await _bkDir();
      await File('${d.path}/$name').writeAsString(data);
      final files = d.listSync().whereType<File>()
          .where((f) => _snapName.hasMatch(f.uri.pathSegments.last)).toList()
        ..sort((a, b) => b.path.compareTo(a.path));
      for (final f in files.skip(14)) {
        await f.delete();
      }
    } catch (_) {}
  }

  Future<List<Map<String, dynamic>>> _snapList() async {
    try {
      final d = await _bkDir();
      final files = d.listSync().whereType<File>()
          .where((f) => _snapName.hasMatch(f.uri.pathSegments.last)).toList()
        ..sort((a, b) => b.path.compareTo(a.path));
      return files
          .map((f) => <String, dynamic>{'n': f.uri.pathSegments.last, 's': f.lengthSync()})
          .toList();
    } catch (_) {
      return <Map<String, dynamic>>[];
    }
  }

  // ---------- отпечаток пальца ----------

  Future<bool> _bioAvailable() async {
    try {
      if (!await _auth.isDeviceSupported()) return false;
      if (!await _auth.canCheckBiometrics) return false;
      final list = await _auth.getAvailableBiometrics();
      return list.isNotEmpty;
    } catch (_) {
      return false;
    }
  }

  Future<bool> _bioAuth(String reason) async {
    if (_authBusy) return false;
    _authBusy = true;
    try {
      return await _auth.authenticate(
        localizedReason: reason,
        options: const AuthenticationOptions(
          biometricOnly: true,
          stickyAuth: true,
        ),
      );
    } catch (_) {
      return false;
    } finally {
      _authBusy = false;
    }
  }

  // ---------- файлы ----------

  /// <input type="file"> на странице: выбор PDF / Excel / CSV / резервной копии.
  Future<List<String>> _pickFiles(FileSelectorParams params) async {
    final result = await FilePicker.platform.pickFiles(
      allowMultiple: params.mode == FileSelectorMode.openMultiple,
    );
    if (result == null) return <String>[];
    return result.files
        .where((f) => f.path != null)
        .map((f) => Uri.file(f.path!).toString())
        .toList();
  }

  /// Сообщения со страницы:
  ///  {t:'save', name, data | b64} — сохранить файл на телефон;
  ///  {t:'ok'}  — страница запустилась; {t:'chk'} — проверить обновление;
  ///  {t:'upd'} — установить обновление; {t:'rb'} — вернуть предыдущую версию;
  ///  {t:'bioq'} — есть ли отпечаток; {t:'bio', reason} — проверить отпечаток.
  Future<void> _onMessage(JavaScriptMessage message) async {
    Map<String, dynamic> msg;
    try {
      msg = jsonDecode(message.message) as Map<String, dynamic>;
    } catch (_) {
      return;
    }
    switch (msg['t']) {
      case 'ok':
        await _onBootOk();
        return;
      case 'chk':
        await _check(silent: false);
        return;
      case 'upd':
        await _update();
        return;
      case 'rb':
        await _rollback();
        return;
      case 'wdg':
        try {
          for (final k in ['title', 'bal', 'sub']) {
            await HomeWidget.saveWidgetData<String>(k, (msg[k] ?? '').toString());
          }
          await HomeWidget.updateWidget(
              qualifiedAndroidName: 'az.mymoney.my_money.MoneyWidgetProvider');
        } catch (_) {}
        return;
      case 'snap':
        await _snapSave((msg['name'] ?? '').toString(), (msg['data'] ?? '').toString());
        return;
      case 'snaps':
        await _js('window.mmSnaps && mmSnaps(${jsonEncode(await _snapList())});');
        return;
      case 'snapget':
        try {
          final name = (msg['name'] ?? '').toString();
          if (!_snapName.hasMatch(name)) return;
          final f = File('${(await _bkDir()).path}/$name');
          if (await f.exists()) {
            final txt = await f.readAsString();
            await _js('window.mmSnapData && mmSnapData(${jsonEncode(name)}, ${jsonEncode(txt)});');
          }
        } catch (_) {}
        return;
      case 'share':
        bool shared = false;
        try {
          final name = (msg['name'] ?? 'MoiDengi.json').toString().replaceAll(RegExp(r'[^\w.\-]'), '_');
          final dir = await getTemporaryDirectory();
          final f = File('${dir.path}/$name');
          await f.writeAsString((msg['data'] ?? '').toString());
          final r = await Share.shareXFiles([XFile(f.path, mimeType: 'application/json')],
              subject: name);
          shared = r.status == ShareResultStatus.success;
        } catch (_) {}
        await _js('window.mmShared && mmShared($shared);');
        return;
      case 'hap':
        switch (msg['k']) {
          case 'ok':
            await HapticFeedback.mediumImpact();
            break;
          case 'warn':
            await HapticFeedback.heavyImpact();
            await Future.delayed(const Duration(milliseconds: 120));
            await HapticFeedback.heavyImpact();
            break;
          default:
            await HapticFeedback.lightImpact();
        }
        return;
      case 'bioq':
        await _js('window.mmBioAvail && mmBioAvail(${await _bioAvailable()});');
        return;
      case 'bio':
        final bioOk = await _bioAuth((msg['reason'] ?? 'Мои деньги').toString());
        await _js('window.mmBio && mmBio($bioOk);');
        return;
      case 'save':
        bool ok = false;
        try {
          final name = (msg['name'] ?? 'Moi_dengi.txt').toString();
          final b64 = msg['b64'];
          final Uint8List bytes = b64 != null
              ? base64Decode(b64.toString())
              : Uint8List.fromList(utf8.encode((msg['data'] ?? '').toString()));
          final path = await FilePicker.platform.saveFile(
            dialogTitle: 'Сохранить файл',
            fileName: name,
            bytes: bytes,
          );
          ok = path != null;
        } catch (_) {
          ok = false;
        }
        await _js('window.mmSaved && window.mmSaved(${ok ? 'true' : 'false'});');
        return;
    }
  }

  /// Кнопка «Назад»: сначала закрывает окна приложения, потом выходит.
  Future<void> _onBack() async {
    final controller = _controller;
    if (controller == null) {
      await SystemNavigator.pop();
      return;
    }
    try {
      final result = await controller
          .runJavaScriptReturningResult('window.mmBack ? mmBack() : false');
      final closed = result == true || result.toString() == 'true';
      if (!closed) await SystemNavigator.pop();
    } catch (_) {
      await SystemNavigator.pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    final controller = _controller;
    final mq = MediaQuery.of(context);
    final kb = (mq.viewInsets.bottom - mq.viewPadding.bottom).clamp(0.0, 10000.0);
    if ((kb - _kb).abs() > 0.5) {
      _kb = kb;
      final h = kb.round();
      WidgetsBinding.instance.addPostFrameCallback(
          (_) => _js('window.mmKb && mmKb($h);'));
    }
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (bool didPop, Object? result) {
        if (!didPop) _onBack();
      },
      child: Scaffold(
        backgroundColor: kBg,
        // Клавиатура не сжимает страницу (раньше окно «прыгало»):
        // высоту клавиатуры сообщаем странице, и она сама сдвигает нужное поле.
        resizeToAvoidBottomInset: false,
        body: SafeArea(
          child: controller == null || _curHtml.isEmpty
              ? const Center(child: CircularProgressIndicator())
              : WebViewWidget(controller: controller),
        ),
      ),
    );
  }
}
