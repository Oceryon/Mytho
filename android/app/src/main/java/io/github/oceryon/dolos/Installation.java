package io.github.oceryon.dolos;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;

/** Reçoit la réponse d'Android à une demande de mise à jour. Fermé aux autres applications (manifeste). */
public class Installation extends BroadcastReceiver {

    @Override
    @SuppressWarnings("deprecation")
    public void onReceive(Context contexte, Intent reponse) {
        int etat = reponse.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (etat == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent demande = reponse.getParcelableExtra(Intent.EXTRA_INTENT);
            if (demande == null) return;
            MainActivity.repondre("confirme", null, null);
            contexte.startActivity(demande.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } else if (etat == PackageInstaller.STATUS_FAILURE_ABORTED) {
            MainActivity.repondre("echec", null, "Installation annulée. Rien n'a changé.");
        } else if (etat != PackageInstaller.STATUS_SUCCESS) {
            MainActivity.repondre("echec", null, "Android a refusé la mise à jour (code " + etat + "). Rien n'a changé.");
        }
    }
}
