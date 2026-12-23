package app.debtmanager;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.util.Log;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.Arrays;

/** Shows the Debt Manager web app full screen, so changes to the app reach the phone without a new APK. */
public class MainActivity extends Activity {
  private static final int PICK = 1, MIC = 2, MAX = 15 * 1024 * 1024;
  private static final String[] MIC_ONLY = { PermissionRequest.RESOURCE_AUDIO_CAPTURE };
  private WebView web;
  private String home, shared;
  private ValueCallback<Uri[]> picking;
  private PermissionRequest asking;

  @Override protected void onCreate(Bundle state) {
    super.onCreate(state);
    home = getString(R.string.home);
    web = new WebView(this);
    web.setBackgroundColor(0xff000000);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setAllowFileAccess(false);
    s.setTextZoom(100);
    web.addJavascriptInterface(new Phone(), "Phone");
    web.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        if (r.getUrl().toString().startsWith(home)) return false;
        if ("https".equals(r.getUrl().getScheme())) {
          try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (ActivityNotFoundException e) { /* no browser */ }
        }
        return true;
      }
      @Override public void onPageFinished(WebView v, String url) { deliver(); }
      @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
        if (!r.isForMainFrame()) return;
        v.loadDataWithBaseURL(null, "<meta name=viewport content='width=device-width'><body style='background:#000;color:#e4f4e8;font:18px sans-serif;padding:30vh 24px;text-align:center'>"
            + "<p>Connect to the internet to open Debt Manager for the first time.</p><p><a style='display:inline-block;padding:16px 28px;border-radius:6px;background:#00e639;color:#000;text-decoration:none;font-weight:bold' href='" + home + "'>Try again</a></p>", "text/html", "utf-8", null);
      }
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { recreate(); return true; }
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> done, FileChooserParams p) {
        if (picking != null) picking.onReceiveValue(null);
        picking = done;
        String[] want = p.getAcceptTypes();
        String type = want != null && want.length > 0 && want[0].startsWith("audio/") ? "audio/*" : "image/*";
        Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type).putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
        try { startActivityForResult(i, PICK); } catch (ActivityNotFoundException e) { picking = null; return false; }
        return true;
      }
      /** Recording your voice: only for this app's own page, and only the microphone. */
      @Override public void onPermissionRequest(PermissionRequest r) {
        Uri from = r.getOrigin();
        boolean mine = from != null && "https".equals(from.getScheme()) && Uri.parse(home).getHost().equals(from.getHost());
        if (!mine || !Arrays.equals(r.getResources(), MIC_ONLY)) { r.deny(); return; }
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) { r.grant(MIC_ONLY); return; }
        if (asking != null) asking.deny();
        asking = r;
        requestPermissions(new String[] { Manifest.permission.RECORD_AUDIO }, MIC);
      }
      @Override public void onPermissionRequestCanceled(PermissionRequest r) { if (asking == r) asking = null; }
    });
    setContentView(web);
    if (state == null) take(getIntent());
    web.loadUrl(home);
  }

  @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); take(i); deliver(); }

  @Override protected void onActivityResult(int code, int result, Intent data) {
    if (code != PICK || picking == null) return;
    Uri[] out = null;
    if (result == RESULT_OK && data != null) {
      ClipData c = data.getClipData();
      if (c != null) { out = new Uri[c.getItemCount()]; for (int n = 0; n < out.length; n++) out[n] = c.getItemAt(n).getUri(); }
      else if (data.getData() != null) out = new Uri[] { data.getData() };
    }
    picking.onReceiveValue(out);
    picking = null;
  }

  @Override public void onRequestPermissionsResult(int code, String[] names, int[] results) {
    if (code != MIC || asking == null) return;
    if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) asking.grant(MIC_ONLY); else asking.deny();
    asking = null;
  }

  /** A screenshot sent here with the phone's Share button. */
  @SuppressWarnings("deprecation")
  private void take(Intent i) {
    if (i == null || !Intent.ACTION_SEND.equals(i.getAction())) return;
    Uri u = i.getParcelableExtra(Intent.EXTRA_STREAM);
    if (u == null || !"content".equals(u.getScheme())) return;
    try (InputStream in = getContentResolver().openInputStream(u)) {
      ByteArrayOutputStream out = new ByteArrayOutputStream();
      byte[] b = new byte[65536];
      for (int n; (n = in.read(b)) > 0; ) { out.write(b, 0, n); if (out.size() > MAX) return; }
      String t = getContentResolver().getType(u);
      if (t == null || !t.matches("image/[a-z]+")) t = "image/png";
      shared = "dmIncoming('" + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP) + "','" + t + "')";
    } catch (Exception e) { Log.w("DebtManager", "Could not read the shared picture", e); }
  }

  private void deliver() {
    String url = web.getUrl();
    if (shared == null || url == null || !url.startsWith(home) || web.getProgress() < 100) return;
    String js = shared;
    shared = null;
    web.evaluateJavascript(js, null);
  }

  @Override protected void onResume() { super.onResume(); web.onResume(); }
  @Override protected void onPause() { web.onPause(); super.onPause(); }
  @Override public void onBackPressed() { moveTaskToBack(true); }

  private class Phone {
    /** Tells the page that it can record here. */
    @JavascriptInterface public boolean mic() { return getPackageManager().hasSystemFeature(PackageManager.FEATURE_MICROPHONE); }
    @JavascriptInterface public void share(String text) {
      runOnUiThread(() -> startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), null)));
    }
  }
}
