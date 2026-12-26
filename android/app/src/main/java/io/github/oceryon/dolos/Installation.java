package io.github.oceryon.dolos;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.util.Log;

/** Reçoit la réponse d'Android à une demande de mise à jour. Fermé aux autres applications (manifeste). */
public class Installation extends BroadcastReceiver {

    static final String VERSION = "version";

    @Override
    @SuppressWarnings("deprecation")
    public void onReceive(Context contexte, Intent reponse) {
        int etat = reponse.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        Log.i("Mytho", "Installation : " + etat + " " + reponse.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
        if (etat == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent demande = reponse.getParcelableExtra(Intent.EXTRA_INTENT);
            if (demande == null) return;
            if (!MainActivity.devant) { // Android n'ouvre pas de fenêtre pour une application qu'on ne regarde pas
                Reveil.aConfirmer(contexte, reponse.getStringExtra(VERSION));
                contexte.getPackageManager().getPackageInstaller().abandonSession(reponse.getIntExtra(PackageInstaller.EXTRA_SESSION_ID, 0));
                return;
            }
            MainActivity.repondre("confirme", null, null);
            contexte.startActivity(demande.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } else if (etat == PackageInstaller.STATUS_FAILURE_ABORTED) {
            MainActivity.repondre("echec", null, "Installation annulée. Rien n'a changé.");
        } else if (etat != PackageInstaller.STATUS_SUCCESS) {
            MainActivity.repondre("echec", null, "Android a refusé la mise à jour (code " + etat + "). Rien n'a changé.");
        }
    }
}
