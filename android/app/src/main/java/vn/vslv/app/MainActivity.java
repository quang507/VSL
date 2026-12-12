package vn.vslv.app;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(VslvPlugin.class);
        super.onCreate(savedInstanceState);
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
}
