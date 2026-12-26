package io.github.oceryon.dolos;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.os.Build;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Cherche la dernière version publiée sur GitHub et la confie à Android pour l'installer.
 * On cherche quand le joueur appuie, à l'ouverture et une fois par jour si son réglage le permet (voir Reveil).
 * Android refuse de lui-même un fichier
 * qui ne porte pas la même signature que l'application installée.
 */
final class MiseAJour {

    private static final String VERSIONS = "https://github.com/Oceryon/Mytho/releases/";
    private static final Pattern ETIQUETTE = Pattern.compile("/releases/tag/v(\\d{1,4}(?:\\.\\d{1,4}){1,3})$");
    private static final int TAILLE_MAX = 30_000_000;

    private MiseAJour() { }

    /** Numéro de la dernière version : GitHub renvoie « latest » vers la page qui porte son nom. */
    static String derniere() throws IOException {
        HttpURLConnection c = ouvrir(VERSIONS + "latest");
        try {
            c.setInstanceFollowRedirects(false);
            c.setRequestMethod("HEAD");
            int code = c.getResponseCode();
            String vers = c.getHeaderField("Location");
            Matcher m = ETIQUETTE.matcher(vers == null ? "" : vers);
            if (code / 100 != 3 || !m.find()) throw new IOException("Réponse inattendue de GitHub : " + code);
            return m.group(1);
        } finally {
            c.disconnect();
        }
    }

    static boolean plusRecente(String a, String b) {
        String[] x = a.split("\\."), y = b.split("\\.");
        for (int i = 0; i < Math.max(x.length, y.length); i++) {
            int d = (i < x.length ? Integer.parseInt(x[i]) : 0) - (i < y.length ? Integer.parseInt(y[i]) : 0);
            if (d != 0) return d > 0;
        }
        return false;
    }

    /** Télécharge, compare à l'empreinte publiée, puis demande l'installation. `seul` : renonce si le jeu est revenu à l'écran. */
    static void installer(Context contexte, String version, boolean seul) throws IOException, GeneralSecurityException {
        String dossier = VERSIONS + "download/v" + version + "/";
        byte[] apk = lire(dossier + "Mytho.apk");
        String attendue = new String(lire(dossier + "Mytho.apk.sha256"), StandardCharsets.US_ASCII).trim().split("\\s+")[0];
        StringBuilder obtenue = new StringBuilder();
        for (byte o : MessageDigest.getInstance("SHA-256").digest(apk)) obtenue.append(String.format("%02x", o));
        if (!attendue.contentEquals(obtenue)) throw new IOException("Fichier abîmé pendant le téléchargement");

        if (seul && MainActivity.devant) return;
        PackageInstaller installateur = contexte.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        p.setAppPackageName(contexte.getPackageName());
        p.setSize(apk.length);
        // Depuis Android 12, une application peut se remplacer elle-même sans rien demander. C'est une demande, pas une garantie.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) p.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        int numero = installateur.createSession(p);
        try (PackageInstaller.Session s = installateur.openSession(numero)) {
            try (OutputStream sortie = s.openWrite("Mytho.apk", 0, apk.length)) {
                sortie.write(apk);
                s.fsync(sortie);
            }
            // Android complète cette intention avec sa réponse : elle doit rester modifiable, et ne viser que nous.
            int options = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ? PendingIntent.FLAG_MUTABLE : 0);
            Intent suite = new Intent(contexte, Installation.class).setPackage(contexte.getPackageName()).putExtra(Installation.VERSION, version);
            s.commit(PendingIntent.getBroadcast(contexte, numero, suite, options).getIntentSender());
        } catch (IOException | RuntimeException rate) {
            installateur.abandonSession(numero);
            throw rate;
        }
    }

    private static HttpURLConnection ouvrir(String adresse) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(adresse).openConnection();
        c.setConnectTimeout(15_000);
        c.setReadTimeout(30_000);
        c.setRequestProperty("User-Agent", "Mytho");
        return c;
    }

    private static byte[] lire(String adresse) throws IOException {
        HttpURLConnection c = ouvrir(adresse);
        try {
            if (c.getResponseCode() != 200) throw new IOException("Fichier introuvable sur GitHub : " + c.getResponseCode());
            ByteArrayOutputStream tout = new ByteArrayOutputStream();
            try (InputStream entree = c.getInputStream()) {
                byte[] bloc = new byte[16_384];
                for (int n; (n = entree.read(bloc)) > 0; ) {
                    tout.write(bloc, 0, n);
                    if (tout.size() > TAILLE_MAX) throw new IOException("Fichier trop gros");
                }
            }
            return tout.toByteArray();
        } finally {
            c.disconnect();
        }
    }
}
