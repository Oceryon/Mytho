package io.github.oceryon.dolos;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.security.GeneralSecurityException;
import java.util.Locale;
import java.util.Map;

/** Affiche le jeu embarqué dans l'application. La page n'a pas accès au réseau : seule MiseAJour s'en sert, sur demande. */
public class MainActivity extends Activity {

    /** Nom de domaine que Google réserve aux fichiers embarqués : il ne mène nulle part. */
    private static final String HOTE = "appassets.androidplatform.net";
    private static final Map<String, String> TYPES = Map.of(
            "html", "text/html", "js", "text/javascript", "css", "text/css", "svg", "image/svg+xml",
            "png", "image/png", "woff2", "font/woff2", "webmanifest", "application/manifest+json");

    private static MainActivity ouverte; // pour lui transmettre la réponse d'Android à une installation

    private WebView vue;
    private volatile String nouvelle; // version trouvée, en attente d'installation
    private int haut, bas;

    @Override
    protected void onCreate(Bundle etat) {
        super.onCreate(etat);
        // Le téléphone passe de main en main : l'écran reste allumé tant que le jeu est ouvert.
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        ouverte = this;
        vue = new WebView(this);
        vue.setBackgroundColor(getColor(R.color.bleu));
        vue.setOverScrollMode(View.OVER_SCROLL_NEVER);
        vue.getSettings().setJavaScriptEnabled(true);
        vue.getSettings().setDomStorageEnabled(true);
        vue.getSettings().setAllowFileAccess(false);
        vue.getSettings().setAllowContentAccess(false);
        vue.getSettings().setBlockNetworkLoads(true);
        vue.setWebViewClient(new Embarque());
        vue.addJavascriptInterface(new Pont(), "DolosAndroid");

        FrameLayout cadre = new FrameLayout(this);
        cadre.addView(vue);
        setContentView(cadre);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) occuperToutLEcran(cadre);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU)
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::retour);

        vue.loadUrl("https://" + HOTE + "/");
    }

    /** Le jeu passe sous les barres du système ; il reçoit leur hauteur pour s'en écarter. */
    private void occuperToutLEcran(View cadre) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return;
        getWindow().setDecorFitsSystemWindows(false);
        cadre.setOnApplyWindowInsetsListener((v, marges) -> {
            Insets barres = marges.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
            int clavier = marges.getInsets(WindowInsets.Type.ime()).bottom;
            v.setPadding(0, 0, 0, clavier);
            float densite = getResources().getDisplayMetrics().density;
            haut = Math.round(barres.top / densite);
            bas = clavier > 0 ? 0 : Math.round(barres.bottom / densite);
            transmettreMarges();
            return WindowInsets.CONSUMED;
        });
    }

    private void transmettreMarges() {
        vue.evaluateJavascript(String.format(Locale.ROOT,
                "document.documentElement.style.setProperty('--haut','%dpx');document.documentElement.style.setProperty('--bas','%dpx')",
                haut, bas), null);
    }

    /** Le jeu recule d'un écran ; à l'accueil, on sort. */
    private void retour() {
        vue.evaluateJavascript("Boolean(window.dolosRetour && window.dolosRetour())", recule -> {
            if (!"true".equals(recule)) finish();
        });
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() { // Android 12 et avant
        retour();
    }

    @Override
    protected void onDestroy() {
        if (ouverte == this) ouverte = null;
        vue.destroy();
        super.onDestroy();
    }

    /** Dit au jeu où en est la mise à jour ; voir dolosMaj dans app.js. */
    static void repondre(String etat, String version, String raison) {
        MainActivity a = ouverte;
        if (a == null) return;
        JSONObject r = new JSONObject();
        try {
            r.put("etat", etat).put("version", version).put("raison", raison);
        } catch (JSONException impossible) {
            return;
        }
        a.runOnUiThread(() -> {
            if (ouverte == a) a.vue.evaluateJavascript("window.dolosMaj(" + r + ")", null);
        });
    }

    private void chercher() {
        try {
            String derniere = MiseAJour.derniere();
            String actuelle = getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
            nouvelle = MiseAJour.plusRecente(derniere, actuelle) ? derniere : null;
            repondre(nouvelle == null ? "ajour" : "disponible", nouvelle, null);
        } catch (IOException | PackageManager.NameNotFoundException rate) {
            repondre("echec", null, "Impossible de joindre GitHub. Es-tu connecté à Internet ?");
        }
    }

    private void installer() {
        String version = nouvelle;
        if (version == null) return;
        try {
            MiseAJour.installer(getApplicationContext(), version);
        } catch (IOException | GeneralSecurityException | RuntimeException rate) {
            repondre("echec", null, "Le téléchargement n'a pas abouti. Rien n'a changé.");
        }
    }

    /** Ce que le jeu peut demander au téléphone. */
    private class Pont {
        @JavascriptInterface
        public void chercherMiseAJour() {
            new Thread(MainActivity.this::chercher).start();
        }

        @JavascriptInterface
        public void installerMiseAJour() {
            new Thread(MainActivity.this::installer).start();
        }

        /** Icônes du système, en haut et en bas de l'écran : claires sur fond de couleur, sombres sur fond blanc. */
        @JavascriptInterface
        public void fond(boolean hautFonce, boolean basFonce) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return;
            runOnUiThread(() -> {
                WindowInsetsController c = getWindow().getInsetsController();
                int enHaut = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS, enBas = WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                if (c != null) c.setSystemBarsAppearance((hautFonce ? 0 : enHaut) | (basFonce ? 0 : enBas), enHaut | enBas);
            });
        }
    }

    private class Embarque extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest demande) {
            Uri adresse = demande.getUrl();
            String chemin = adresse.getPath();
            if (HOTE.equals(adresse.getHost()) && chemin != null) {
                String fichier = chemin.equals("/") ? "index.html" : chemin.substring(1);
                String type = TYPES.get(fichier.substring(fichier.lastIndexOf('.') + 1));
                try {
                    if (type != null) return new WebResourceResponse(type, "utf-8", getAssets().open("app/" + fichier));
                } catch (IOException absent) {
                    // réponse vide ci-dessous
                }
            }
            return new WebResourceResponse("text/plain", "utf-8", 404, "Introuvable", Map.of(), new ByteArrayInputStream(new byte[0]));
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest demande) {
            if (HOTE.equals(demande.getUrl().getHost())) return false;
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, demande.getUrl()));
            } catch (ActivityNotFoundException sansNavigateur) {
                // rien à ouvrir
            }
            return true;
        }

        @Override
        public void onPageFinished(WebView v, String adresse) {
            transmettreMarges();
        }
    }
}
