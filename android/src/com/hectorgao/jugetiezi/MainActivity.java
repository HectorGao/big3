package com.hectorgao.jugetiezi;

import android.app.Activity;
import android.app.AlertDialog;
import android.webkit.JsResult;
import android.content.Intent;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.AtomicFile;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/preview/index.html";
    private static final int EXPORT = 1, IMPORT = 2;
    private static final int MAX_BYTES = 5_000_000;
    private final ExecutorService files = Executors.newSingleThreadExecutor();
    private WebView web;
    private String outgoing;
    private volatile String incoming;
    private boolean selecting;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout root = new FrameLayout(this);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                Insets box = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(box.left, box.top, box.right, box.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        web = new WebView(this);
        web.setBackgroundColor(0xfff6f6f0);
        root.addView(web);
        setContentView(root);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onJsConfirm(WebView view, String url, String message, JsResult result) {
                if (!local(Uri.parse(url)) || isFinishing()) {
                    result.cancel();
                    return true;
                }
                boolean restore = message.startsWith("备份含 ");
                new AlertDialog.Builder(MainActivity.this)
                    .setTitle(restore ? "恢复备份" : "举个铁子")
                    .setMessage(message)
                    .setNegativeButton("取消", (dialog, which) -> result.cancel())
                    .setPositiveButton(restore ? "替换恢复" : "确认", (dialog, which) -> result.confirm())
                    .setOnCancelListener(dialog -> result.cancel())
                    .show();
                return true;
            }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                return !local(uri) || !"/preview/index.html".equals(uri.getPath());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String path = uri.getPath();
                if (local(uri) && "GET".equals(request.getMethod()) && path != null
                        && path.matches("/[a-zA-Z0-9_./-]+") && !path.contains("..")) {
                    String mime = path.endsWith(".js") ? "text/javascript"
                        : path.endsWith(".css") ? "text/css"
                        : path.endsWith(".jpg") ? "image/jpeg"
                        : path.equals("/preview/index.html") ? "text/html" : null;
                    if (mime != null) {
                        try {
                            return new WebResourceResponse(mime, mime.equals("image/jpeg") ? null : "utf-8",
                                getAssets().open("www" + path));
                        } catch (IOException missing) { /* fail closed */ }
                    }
                }
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                    Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
            }
        });
        web.addJavascriptInterface(new BackupFiles(), "IronBackup");
        web.addJavascriptInterface(new TrainingFiles(), "IronStorage");
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        }
        web.loadUrl(HOME + "#overview");
    }

    private static boolean local(Uri uri) {
        return "https".equals(uri.getScheme()) && HOST.equals(uri.getAuthority());
    }

    @Override public void onBackPressed() { back(); }
    private void back() {
        web.evaluateJavascript("(()=>{const d=document.querySelector('dialog[open]');"
            + "if(!d)return false;if(d.dispatchEvent(new Event('cancel',{cancelable:true})))d.close();return true})()", closed -> {
            if ("true".equals(closed)) return;
            if (web.canGoBack()) web.goBack();
            else moveTaskToBack(true);
        });
    }

    // WebView localStorage may acknowledge writes before they survive a process stop.
    // Only the store's own keys are accepted. All I/O runs on the JS bridge thread.
    private final class TrainingFiles {
        private AtomicFile record(String key) {
            if (key == null || !key.matches("three-lift-v1(?:-(?:import|migration|v[2-5])-backup)?")) {
                throw new IllegalArgumentException();
            }
            return new AtomicFile(new File(getFilesDir(), key + ".json"));
        }

        @JavascriptInterface public synchronized String read(String key) {
            try {
                AtomicFile file = record(key);
                try {
                    return new String(file.readFully(), StandardCharsets.UTF_8);
                } catch (FileNotFoundException e) {
                    // Only a genuinely absent file permits fallback to an earlier APK's data.
                    if (!file.getBaseFile().exists() && !new File(file.getBaseFile() + ".bak").exists()) return null;
                    return "";
                }
            } catch (IOException | RuntimeException e) {
                return "";
            }
        }

        @JavascriptInterface public synchronized boolean write(String key, String raw) {
            try {
                AtomicFile file = record(key);
                byte[] bytes = raw.getBytes(StandardCharsets.UTF_8);
                if (bytes.length == 0 || bytes.length > MAX_BYTES) return false;
                FileOutputStream out = file.startWrite();
                try {
                    out.write(bytes);
                    out.getFD().sync();
                } catch (IOException | RuntimeException e) {
                    file.failWrite(out);
                    return false;
                }
                file.finishWrite(out);
                return Arrays.equals(bytes, file.readFully());
            } catch (IOException | RuntimeException e) {
                return false;
            }
        }
    }

    // Only the system picker grants a URI for user-directed transfers.
    private final class BackupFiles {
        @JavascriptInterface public void save(String raw) { runOnUiThread(() -> choose(EXPORT, raw)); }
        @JavascriptInterface public void open() { runOnUiThread(() -> choose(IMPORT, null)); }
        @JavascriptInterface public String take() {
            String raw = incoming;
            incoming = null;
            return raw;
        }
    }

    private void choose(int operation, String raw) {
        if (selecting || isDestroyed()) return;
        Intent intent = new Intent(operation == EXPORT ? Intent.ACTION_CREATE_DOCUMENT : Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        if (operation == EXPORT) {
            intent.setType("application/json");
            intent.putExtra(Intent.EXTRA_TITLE, "jugetiezi-" + LocalDate.now() + ".json");
        } else {
            intent.setType("*/*"); // Some messenger/file providers use text/plain for JSON.
        }
        try {
            outgoing = raw;
            selecting = true;
            startActivityForResult(intent, operation);
        } catch (RuntimeException e) {
            outgoing = null;
            selecting = false;
            message("无法打开文件选择器，请检查系统文件应用。");
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request != IMPORT && request != EXPORT) return;
        String raw = outgoing;
        outgoing = null;
        selecting = false;
        if (result != RESULT_OK) return;
        Uri uri = data == null ? null : data.getData();
        if (uri == null || !"content".equals(uri.getScheme()) || (request == EXPORT && raw == null)) {
            message("文件不可用，请重新选择。");
            return;
        }
        files.execute(() -> {
            try {
                if (request == EXPORT) {
                    try (OutputStream out = getContentResolver().openOutputStream(uri, "wt")) {
                        if (out == null) throw new IOException();
                        out.write(raw.getBytes(StandardCharsets.UTF_8));
                    }
                    message("备份已保存，请妥善保管。");
                } else {
                    try (InputStream in = getContentResolver().openInputStream(uri);
                         ByteArrayOutputStream buffer = new ByteArrayOutputStream()) {
                        if (in == null) throw new IOException();
                        byte[] bytes = new byte[8192];
                        int n;
                        while ((n = in.read(bytes)) != -1) {
                            if (buffer.size() + n > MAX_BYTES) throw new IOException();
                            buffer.write(bytes, 0, n);
                        }
                        incoming = buffer.toString("UTF-8");
                    }
                    runOnUiThread(() -> {
                        if (!isDestroyed()) web.evaluateJavascript("window.loadIronBackup()", null);
                    });
                }
            } catch (IOException | RuntimeException e) {
                message(request == IMPORT ? "读取失败，请选择不超过 5 MB 的 JSON 备份。" : "备份未保存，请检查存储空间。");
            }
        });
    }

    private void message(String text) {
        runOnUiThread(() -> {
            if (!isDestroyed()) Toast.makeText(this, text, Toast.LENGTH_LONG).show();
        });
    }

    @Override protected void onDestroy() {
        files.shutdown();
        web.removeJavascriptInterface("IronStorage");
        web.removeJavascriptInterface("IronBackup");
        web.destroy();
        super.onDestroy();
    }
}
