package vn.vslv.app;

import android.os.Bundle;
import android.os.SystemClock;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {

    private static final String KEY_URL = "vslv.url";
    private static long lastRendererCrash = 0;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(VslvPlugin.class);
        super.onCreate(savedInstanceState);
        if (getBridge() == null) return; // máy không có WebView dùng được: Capacitor đã hiện màn báo lỗi

        // Hệ thống dựng lại Activity (thiếu RAM, đổi cỡ chữ): mở lại đúng trang đang học thay vì trang chủ
        String url = savedInstanceState == null ? null : savedInstanceState.getString(KEY_URL);
        if (url != null && url.startsWith(getBridge().getLocalUrl() + "/")) getBridge().getWebView().loadUrl(url);

        // Thiếu RAM, Android giết tiến trình vẽ của WebView. Không nhận xử lý thì cả app bị tắt theo.
        getBridge()
            .addWebViewListener(
                new WebViewListener() {
                    @Override
                    public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                        long now = SystemClock.elapsedRealtime();
                        boolean loop = lastRendererCrash != 0 && now - lastRendererCrash < 10_000;
                        lastRendererCrash = now;
                        if (loop) return false; // chết liên tiếp: để hệ thống đóng app, đừng dựng lại mãi
                        recreate();
                        return true;
                    }
                }
            );

        // Nút / cử chỉ Back của Android: lùi trong app như trình duyệt. Không có đoạn này thì bấm Back ở
        // bất kỳ màn nào cũng thoát app. Hết lịch sử thì đưa app xuống nền (giữ nguyên trạng thái).
        getOnBackPressedDispatcher()
            .addCallback(
                this,
                new OnBackPressedCallback(true) {
                    @Override
                    public void handleOnBackPressed() {
                        WebView web = getBridge() != null ? getBridge().getWebView() : null;
                        if (web != null && web.canGoBack()) web.goBack();
                        else moveTaskToBack(true);
                    }
                }
            );
    }

    @Override
    public void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        WebView web = getBridge() != null ? getBridge().getWebView() : null;
        if (web != null) out.putString(KEY_URL, web.getUrl());
    }
}
