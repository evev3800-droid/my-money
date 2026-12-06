package az.mymoney.my_money

import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.SharedPreferences
import android.net.Uri
import android.widget.RemoteViews
import es.antonborri.home_widget.HomeWidgetLaunchIntent
import es.antonborri.home_widget.HomeWidgetProvider

/** Виджет «Мои деньги» на главном экране: баланс, месяц, кнопка «+». */
class MoneyWidgetProvider : HomeWidgetProvider() {
    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray,
        widgetData: SharedPreferences
    ) {
        appWidgetIds.forEach { id ->
            val views = RemoteViews(context.packageName, R.layout.money_widget).apply {
                setTextViewText(R.id.w_title, widgetData.getString("title", "Мои деньги"))
                setTextViewText(R.id.w_bal, widgetData.getString("bal", "—"))
                setTextViewText(R.id.w_sub, widgetData.getString("sub", ""))
                setOnClickPendingIntent(
                    R.id.w_root,
                    HomeWidgetLaunchIntent.getActivity(context, MainActivity::class.java, Uri.parse("mymoney://open"))
                )
                setOnClickPendingIntent(
                    R.id.w_add,
                    HomeWidgetLaunchIntent.getActivity(context, MainActivity::class.java, Uri.parse("mymoney://add"))
                )
            }
            appWidgetManager.updateAppWidget(id, views)
        }
    }
}
