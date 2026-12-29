package app.troquel.cut;

import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.appcompat.app.AppCompatActivity;
import androidx.webkit.WebViewAssetLoader;
import java.io.OutputStream;

public class MainActivity extends AppCompatActivity {
    private WebView webView;
    private ValueCallback<Uri[]> fileCallback;

    private final ActivityResultLauncher<Intent> picker =
            registerForActivityResult(
                    new ActivityResultContracts.StartActivityForResult(),
                    result -> {
                        if (fileCallback == null) return;
                        Uri[] uris = WebChromeClient.FileChooserParams.parseResult(
                                result.getResultCode(), result.getData());
                        fileCallback.onReceiveValue(uris);
                        fileCallback = null;
                    });

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        WebViewAssetLoader assets =
                new WebViewAssetLoader.Builder()
                        .addPathHandler("/", new WebViewAssetLoader.AssetsPathHandler(this))
                        .build();
        webView = new WebView(this);
        setContentView(webView);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        webView.addJavascriptInterface(new Downloads(), "TroquelDownload");
        webView.setWebChromeClient(
                new WebChromeClient() {
                    @Override
                    public boolean onShowFileChooser(
                            WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                        if (fileCallback != null) fileCallback.onReceiveValue(null);
                        fileCallback = callback;
                        picker.launch(params.createIntent());
                        return true;
                    }
                });
        webView.setWebViewClient(
                new android.webkit.WebViewClient() {
                    @Override
                    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                        return assets.shouldInterceptRequest(request.getUrl());
                    }

                    @Override
                    public void onPageFinished(WebView view, String url) {
                        view.evaluateJavascript(DOWNLOAD_HOOK, null);
                    }
                });
        webView.loadUrl("https://appassets.androidplatform.net/index.html");
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    private final class Downloads {
        @JavascriptInterface
        public void save(String filename, String base64) {
            runOnUiThread(() -> writeDownload(filename, base64));
        }
    }

    private void writeDownload(String filename, String base64) {
        String name = filename == null || filename.trim().isEmpty() ? "troquel.png" : filename;
        String mime = name.endsWith(".zip") ? "application/zip" : "image/png";
        try {
            byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
            ContentValues values = new ContentValues();
            values.put(MediaStore.Downloads.DISPLAY_NAME, name);
            values.put(MediaStore.Downloads.MIME_TYPE, mime);
            values.put(MediaStore.Downloads.IS_PENDING, 1);
            Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
            if (uri == null) throw new IllegalStateException("sin destino");
            try (OutputStream out = getContentResolver().openOutputStream(uri)) {
                if (out == null) throw new IllegalStateException("sin salida");
                out.write(bytes);
            }
            values.clear();
            values.put(MediaStore.Downloads.IS_PENDING, 0);
            getContentResolver().update(uri, values, null, null);
            Toast.makeText(this, "Guardado en Descargas: " + name, Toast.LENGTH_LONG).show();
        } catch (Exception error) {
            Toast.makeText(this, "No pude guardar el archivo", Toast.LENGTH_LONG).show();
        }
    }

    private static final String DOWNLOAD_HOOK =
            "(function(){if(window.__troquelDownload)return;window.__troquelDownload=1;"
                    + "document.addEventListener('click',function(event){"
                    + "var node=event.target;while(node&&node.tagName!=='A')node=node.parentElement;"
                    + "if(!node||!node.href||node.href.indexOf('blob:')!==0)return;"
                    + "event.preventDefault();var name=node.getAttribute('download')||'troquel.png';"
                    + "fetch(node.href).then(function(res){return res.blob()}).then(function(blob){"
                    + "var reader=new FileReader();reader.onloadend=function(){"
                    + "var data=String(reader.result||'');var comma=data.indexOf(',');"
                    + "TroquelDownload.save(name,data.slice(comma+1));};"
                    + "reader.readAsDataURL(blob);});},true);})();";
}
