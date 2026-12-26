package io.github.oceryon.dolos;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.util.Log;

import java.io.IOException;
import java.security.GeneralSecurityException;

/**
 * Android réveille Mytho pour qu'il se mette à jour tout seul : une fois par jour en Wi-Fi, et deux minutes après qu'on l'a quitté.
 * Rien ne s'installe tant que le jeu est à l'écran, car Android le ferme pour le remplacer.
 */
public class Reveil extends JobService {

    static final int CHAQUE_JOUR = 1, BIENTOT = 2;
    private static final String SEUL = "seul", A_CONFIRMER = "aConfirmer";

    private static SharedPreferences memoire(Context c) {
        return c.getSharedPreferences("miseAJour", MODE_PRIVATE);
    }

    static void autoriser(Context c, boolean oui) {
        memoire(c).edit().putBoolean(SEUL, oui).apply();
    }

    /** Ce téléphone veut une confirmation : inutile de recommencer sans personne pour la donner. */
    static void aConfirmer(Context c, String version) {
        memoire(c).edit().putString(A_CONFIRMER, version).apply();
    }

    /** Mytho peut-il installer cette version sans qu'on le regarde ? */
    static boolean possible(Context c, String version) {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && memoire(c).getBoolean(SEUL, true)
                && c.getPackageManager().canRequestPackageInstalls() && !version.equals(memoire(c).getString(A_CONFIRMER, null));
    }

    static void prevoir(Context c, int numero) {
        JobScheduler horaires = c.getSystemService(JobScheduler.class);
        // Redemandé à chaque ouverture, le délai d'un jour repartirait de zéro.
        if (horaires == null || horaires.getPendingJob(numero) != null) return;
        JobInfo.Builder b = new JobInfo.Builder(numero, new ComponentName(c, Reveil.class)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_UNMETERED);
        if (numero == CHAQUE_JOUR) b.setPeriodic(24 * 3_600_000L).setRequiresBatteryNotLow(true);
        else b.setMinimumLatency(120_000);
        horaires.schedule(b.build());
    }

    @Override
    public boolean onStartJob(JobParameters p) {
        new Thread(() -> {
            boolean plusTard = false;
            try {
                String version = MiseAJour.derniere();
                String actuelle = getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
                if (MiseAJour.plusRecente(version, actuelle) && possible(this, version)) MiseAJour.installer(getApplicationContext(), version, true);
            } catch (IOException | GeneralSecurityException | PackageManager.NameNotFoundException | RuntimeException rate) {
                Log.w("Mytho", "Mise à jour remise à plus tard", rate);
                plusTard = true;
            }
            jobFinished(p, plusTard);
        }).start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters p) {
        return true;
    }
}
