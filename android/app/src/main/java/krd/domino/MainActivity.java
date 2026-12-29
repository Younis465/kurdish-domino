package krd.domino;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

/** Shows the online game full screen, with microphone, file picking, WhatsApp links and the back button. */
public class MainActivity extends Activity {
    private static final int PICK = 1, MIC = 2;
    private WebView web;
    private String home, wanted;
    private ValueCallback<Uri[]> picking;
    private PermissionRequest asking;

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        home = "https://" + getString(R.string.game_host);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(getColor(R.color.night));
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.night));
        root.addView(web);
        if (Build.VERSION.SDK_INT >= 30) root.setOnApplyWindowInsetsListener((v, in) -> { // keep clear of the bars, notch and keyboard
            Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            v.setPadding(i.left, i.top, i.right, i.bottom);
            return WindowInsets.CONSUMED;
        });
        setContentView(root);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setUserAgentString(s.getUserAgentString() + " KurdishDominoApp");

        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (!r.isForMainFrame()) return false;
                Uri u = r.getUrl();
                if ("https".equals(u.getScheme()) && getString(R.string.game_host).equals(u.getHost())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (ActivityNotFoundException e) { /* nothing can open it */ }
                return true; // WhatsApp and everything else opens outside the game
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (!r.isForMainFrame()) return;
                wanted = r.getUrl().toString();
                v.loadDataWithBaseURL(home, "<html dir=rtl><meta name=viewport content='width=device-width'><body style='background:#2b1354;color:#fff;font:20px sans-serif;display:grid;place-content:center;height:95vh;text-align:center;gap:24px'><b>"
                    + getString(R.string.offline) + "</b><a style='background:#ffc53a;color:#5b2500;padding:16px 26px;border-radius:18px;text-decoration:none;font-weight:bold' href='" + wanted + "'>" + getString(R.string.retry) + "</a>", "text/html", "utf-8", null);
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest q) {
                boolean mic = false;
                for (String r : q.getResources()) mic |= PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r);
                if (!mic || !getString(R.string.game_host).equals(q.getOrigin().getHost())) { q.deny(); return; }
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) q.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                else { asking = q; requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, MIC); }
            }
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (picking != null) picking.onReceiveValue(null);
                picking = cb;
                try { startActivityForResult(p.createIntent(), PICK); } catch (ActivityNotFoundException e) { picking = null; return false; }
                return true;
            }
        });
        if (saved == null || web.restoreState(saved) == null) web.loadUrl(address(getIntent()));
    }

    private String address(Intent i) {
        Uri u = i == null ? null : i.getData();
        boolean room = u != null && getString(R.string.game_host).equals(u.getHost()) && u.getPath() != null && u.getPath().matches("/r/\\d{6}");
        return room ? home + u.getPath() : home + "/";
    }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); if (i.getData() != null) web.loadUrl(address(i)); }
    @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); web.saveState(b); }
    @Override protected void onPause() { super.onPause(); CookieManager.getInstance().flush(); }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
    @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else moveTaskToBack(true); }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        if (code != PICK || picking == null) return;
        picking.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
        picking = null;
    }
    @Override public void onRequestPermissionsResult(int code, String[] names, int[] got) {
        if (code != MIC || asking == null) return;
        if (got.length > 0 && got[0] == PackageManager.PERMISSION_GRANTED) asking.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE}); else asking.deny();
        asking = null;
    }
}
