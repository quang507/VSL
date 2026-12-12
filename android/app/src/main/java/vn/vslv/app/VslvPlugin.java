package vn.vslv.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Những việc WebView Android không tự làm được: chia sẻ, lưu file ra máy, mở trang quyền của app (gọi từ lib/share.ts). */
@CapacitorPlugin(name = "Vslv")
public class VslvPlugin extends Plugin {

    @PluginMethod
    public void shareText(PluginCall call) {
        Intent send = new Intent(Intent.ACTION_SEND);
        send.setType("text/plain");
        send.putExtra(Intent.EXTRA_SUBJECT, call.getString("title", ""));
        send.putExtra(Intent.EXTRA_TEXT, call.getString("text", ""));
        getActivity().startActivity(Intent.createChooser(send, null));
        call.resolve();
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getContext().getPackageName(), null));
        getActivity().startActivity(i);
        call.resolve();
    }

    @PluginMethod
    public void saveText(PluginCall call) {
        Intent create = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        create.addCategory(Intent.CATEGORY_OPENABLE);
        create.setType("application/json");
        create.putExtra(Intent.EXTRA_TITLE, call.getString("name", "vslv.json"));
        startActivityForResult(call, create, "onSaved");
    }

    @ActivityCallback
    private void onSaved(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject out = new JSObject();
        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) {
            out.put("saved", false);
            call.resolve(out);
            return;
        }
        // Nơi lưu có thể là Google Drive (ghi qua mạng): không ghi trên luồng giao diện
        getBridge()
            .execute(() -> {
                try (OutputStream os = getContext().getContentResolver().openOutputStream(data.getData(), "wt")) {
                    if (os == null) throw new IOException("Không mở được file để ghi");
                    os.write(call.getString("content", "").getBytes(StandardCharsets.UTF_8));
                    out.put("saved", true);
                    call.resolve(out);
                } catch (Exception e) {
                    call.reject("Không ghi được file", e);
                }
            });
    }
}
