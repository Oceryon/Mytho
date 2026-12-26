"""Installe l'application sur un téléphone simulé et y joue : lancé par GitHub, pas à la main.

Lit l'écran comme le ferait un lecteur d'écran (uiautomator), donc sans rien savoir du code.
"""
import re
import subprocess
import sys
import time
from pathlib import Path

PAQUET = "io.github.oceryon.dolos"
CAPTURES = Path("captures-android")
CAPTURES.mkdir(exist_ok=True)


def adb(*args, **kw):
    return subprocess.run(["adb", *args], check=True, capture_output=True, timeout=60, **kw).stdout


def ecran():
    for _ in range(5):
        r = subprocess.run(["adb", "exec-out", "uiautomator", "dump", "/dev/tty"], capture_output=True, timeout=60)
        xml = r.stdout.decode("utf-8", "replace")
        if "<hierarchy" in xml:
            return xml
        time.sleep(1)
    return ""


def zone(xml, texte):
    m = re.search(r'<node[^>]*?(?:text|content-desc|class)="[^"]*' + re.escape(texte)
                  + r'[^"]*"[^>]*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', xml)
    if m:
        x1, y1, x2, y2 = map(int, m.groups())
        return (x1 + x2) // 2, (y1 + y2) // 2
    return None


def ecarter_alerte(xml):
    """Le téléphone simulé est lent : ses propres logiciels se figent parfois par-dessus le jeu."""
    m = re.search(r"text=\"([^\"]*) (?:isn't responding|keeps stopping)\"", xml)
    if not m:
        return False
    if "Mytho" in m[1]:
        photo("plantage")
        sys.exit(f"L'application est en panne : {m[0]}")
    print("Fenêtre du système écartée :", m[1])
    bouton = zone(xml, "Wait") or zone(xml, "Close app")
    if bouton:
        adb("shell", "input", "tap", *map(str, bouton))
    time.sleep(2)
    return True


def trouver(texte, delai=60):
    """Centre de l'élément qui porte ce texte."""
    fin = time.time() + delai
    while time.time() < fin:
        xml = ecran().replace("\u00a0", " ").replace("&#160;", " ").replace("&apos;", "'").replace("&#39;", "'")
        ecarter_alerte(xml)
        point = zone(xml, texte)
        if point:
            return point
        time.sleep(1)
    photo("echec")
    (CAPTURES / "echec.xml").write_text(ecran(), encoding="utf-8")
    (CAPTURES / "journal.txt").write_bytes(adb("logcat", "-d", "-t", "800"))
    sys.exit(f"Introuvable à l'écran : {texte}")


def toucher(texte):
    x, y = trouver(texte)
    adb("shell", "input", "tap", str(x), str(y))


def champs():
    """Contenu des champs, de haut en bas : les joueurs, puis celui où l'on tape."""
    return re.findall(r'<node[^>]*? text="([^"]*)"[^>]*? class="android.widget.EditText"', ecran())


def viser_la_saisie():
    """Écarte ce qui masque le jeu, puis touche le champ où l'on tape : le dernier de l'écran."""
    while ecarter_alerte(xml := ecran()):
        pass
    zones = re.findall(r'class="android.widget.EditText"[^>]*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', xml)
    if zones:
        x1, y1, x2, y2 = map(int, zones[-1])
        adb("shell", "input", "tap", str(x2 - 40), str((y1 + y2) // 2))
        time.sleep(1)


def saisir(nom, arrive=lambda nom: champs()[-2:] == [nom, ""]):
    """Tape un prénom ou un indice et ne valide que s'il est arrivé entier : le clavier simulé perd parfois des lettres."""
    for _ in range(8):
        viser_la_saisie()
        if champs()[-1:] not in ([""], []):
            adb("shell", "input", "keyevent", "123", *["67"] * 20)  # fin du champ, puis tout effacer
            time.sleep(1)
        adb("shell", "input", "text", nom)
        time.sleep(1.5)
        if champs()[-1:] != [nom]:
            continue
        adb("shell", "input", "keyevent", "66")
        for _ in range(10):
            if arrive(nom):
                return
            time.sleep(1)
    photo("echec")
    sys.exit(f"Impossible de saisir {nom}")


def photo(nom):
    (CAPTURES / f"{nom}.png").write_bytes(adb("exec-out", "screencap", "-p"))


def verifier_sante():
    """Sans les fenêtres d'erreur, c'est le journal du téléphone qui dit si le jeu s'est figé ou a planté."""
    journal = adb("logcat", "-d", "-b", "main,system,crash").decode("utf-8", "replace")
    pannes = [l for l in journal.splitlines() if re.search(rf"ANR in {re.escape(PAQUET)}|Process: {re.escape(PAQUET)}\b", l)]
    if pannes:
        (CAPTURES / "journal.txt").write_text(journal, encoding="utf-8")
        sys.exit("L'application est en panne : " + pannes[0])


# Le lanceur du téléphone simulé se fige sans cesse, et sa fenêtre d'alerte couvre le jeu : on ne l'affiche plus.
# Android ne relit ce réglage qu'à un changement de configuration, d'où l'aller-retour en mode nuit.
adb("shell", "settings", "put", "global", "hide_error_dialogs", "1")
adb("shell", "cmd", "uimode", "night", "yes")
time.sleep(20)  # le téléphone simulé finit de démarrer
adb("shell", "cmd", "uimode", "night", "no")
time.sleep(3)
photo("0-telephone")  # avant le jeu, pour distinguer ses défauts de ceux du téléphone simulé
adb("install", "-r", sys.argv[1])
adb("shell", "am", "start", "-W", "-n", f"{PAQUET}/.MainActivity")
trouver("Nouvelle partie", 90)
photo("1-accueil")

toucher("Nouvelle partie")
trouver("La table")
toucher("EditText")  # le champ garde ensuite la main d'un prénom à l'autre
for nom in ("Alice", "Bruno", "Chloe"):
    saisir(nom)
photo("2-clavier")
adb("shell", "input", "keyevent", "111")  # ferme le clavier
time.sleep(1)
toucher("Distribuer les mots")

for nom in ("Alice", "Bruno", "Chloe"):
    trouver(nom)
    x, y = trouver("Maintiens pour voir")
    appui = subprocess.Popen(["adb", "shell", "input", "swipe", str(x), str(y), str(x), str(y), "2500"])
    time.sleep(1.2)
    photo(f"3-mot-{nom}")
    appui.wait(30)
    toucher("C'est retenu")
trouver("Passer au vote")

# Un indice se note clavier ouvert, et reste dans la liste
saisir("Froid", lambda mot: champs()[-1:] == [""] and zone(ecran(), mot))
photo("4-indice")
adb("shell", "input", "keyevent", "111")
time.sleep(1)
trouver("Passer au vote")
photo("4-discussion")

# Bouton retour : la discussion ramène à l'accueil, puis l'accueil fait sortir
adb("shell", "input", "keyevent", "4")
trouver("Reprendre la partie")
photo("5-reprise")

# La partie survit à la fermeture de l'application
adb("shell", "am", "force-stop", PAQUET)
adb("shell", "am", "start", "-W", "-n", f"{PAQUET}/.MainActivity")
toucher("Reprendre la partie")
trouver("Passer au vote")
trouver("Froid")
adb("shell", "input", "keyevent", "4")
trouver("Reprendre la partie")
adb("shell", "input", "keyevent", "4")
time.sleep(3)
devant = adb("shell", "dumpsys", "activity", "activities").decode("utf-8", "replace")
if re.search(r"topResumedActivity=.*" + re.escape(PAQUET), devant):
    sys.exit("Le bouton retour ne sort pas de l'application depuis l'accueil")
verifier_sante()
print("Partie jouée, reprise après fermeture, sortie par le bouton retour.")


# --- Mise à jour : une fausse version ancienne trouve la dernière publiée, la télécharge et l'installe ---

def version():
    m = re.search(r"versionName=(\S+)", adb("shell", "dumpsys", "package", PAQUET).decode("utf-8", "replace"))
    return m[1] if m else None


def descendre_jusqu_a(texte):
    """Le bouton est plus bas que l'écran : on fait défiler jusqu'à le voir en entier."""
    for _ in range(15):
        point = zone(ecran(), texte)
        if point and 300 < point[1] < 2200:
            return point
        adb("shell", "input", "swipe", "540", "1700", "540", "1000", "400")
        time.sleep(1)
    photo("echec")
    sys.exit(f"Introuvable en faisant défiler : {texte}")


# Le bouton des réglages : la version essayée est plus récente que la dernière publiée
adb("shell", "am", "start", "-W", "-n", f"{PAQUET}/.MainActivity")
toucher("Réglages")
trouver("La partie")
photo("6-reglages")
x, y = descendre_jusqu_a("Chercher une mise à jour")
photo("7-application")
adb("shell", "input", "tap", str(x), str(y))
trouver("Mytho est à jour")

# Un message partagé vers Mytho y dépose ses mots, puis Mytho en confie un à une autre application
adb("shell", "am", "start", "-W", "-a", "android.intent.action.SEND", "-t", "text/plain",
    "--es", "android.intent.extra.TEXT", "'Chat|Chien'", "-p", PAQUET)
trouver("Des mots pour toi")
photo("8-recu")
toucher("Ajouter à mes mots")
trouver("1 paire ajoutée")
adb("shell", "input", "keyevent", "4")
trouver("Nouvelle partie")
toucher("Partager")
toucher("Envoyer le lien")
for _ in range(20):
    devant = adb("shell", "dumpsys", "activity", "activities").decode("utf-8", "replace")
    if re.search(r"(?i)topResumedActivity=.*(chooser|resolver)", devant):
        break
    time.sleep(1)
else:
    photo("echec")
    sys.exit("Le bouton « Envoyer le lien » n'ouvre pas le choix d'une application")
photo("8-envoi")
verifier_sante()
print("Message reçu, lien confié à une autre application.")

# Une seule fois, le joueur accepte que Mytho installe ses versions : appops tient lieu de cet accord.
def ancienne():
    # Android demande une confirmation si la même application s'est déjà remplacée il y a moins de trente secondes.
    time.sleep(35)
    adb("uninstall", PAQUET)
    adb("install", sys.argv[2])
    assert version() == "0.9.0", version()
    adb("shell", "appops", "set", PAQUET, "REQUEST_INSTALL_PACKAGES", "allow")
    adb("logcat", "-c")
    adb("shell", "am", "start", "-W", "-n", f"{PAQUET}/.MainActivity")
    trouver(" disponible")


def attendre_la_nouvelle(comment):
    for _ in range(60):
        if version() not in ("0.9.0", None):
            break
        time.sleep(1)
    else:
        photo("echec")
        (CAPTURES / "journal.txt").write_bytes(adb("logcat", "-d"))
        sys.exit(f"{comment} : la version installée n'a pas changé\n" + adb("logcat", "-d", "-s", "Mytho").decode("utf-8", "replace"))
    # Android ferme l'application pour la remplacer, parfois juste après avoir annoncé la nouvelle version :
    # une ouverture trop rapide est emportée avec elle. On rouvre, comme un joueur, et verifier_sante() dit si c'était une panne.
    for _ in range(4):
        adb("shell", "am", "start", "-W", "-n", f"{PAQUET}/.MainActivity")
        limite = time.time() + 15
        while time.time() < limite and not (ouvert := zone(ecran(), "Nouvelle partie")):
            time.sleep(1)
        if ouvert:
            break
        print("Rouverte trop tôt :", adb("logcat", "-d", "-b", "events", "-e", PAQUET).decode("utf-8", "replace")[-1500:])
    trouver("Nouvelle partie")
    verifier_sante()
    print(f"{comment} : de 0.9.0 à", version())


ancienne()
trouver("quand tu quitteras le jeu")
photo("9-disponible")
toucher("Installer")
attendre_la_nouvelle("Mise à jour demandée d'un appui, sans confirmation")

for numero, comment in ((2, "Quitté, le jeu se met à jour seul"), (1, "Réveillé par Android une fois par jour, il se met à jour seul")):
    ancienne()
    adb("shell", "input", "keyevent", "KEYCODE_HOME")
    time.sleep(3)
    if numero == 1:
        adb("shell", "am", "kill", PAQUET)
    print(adb("shell", "cmd", "jobscheduler", "run", "-f", PAQUET, str(numero)).decode("utf-8", "replace").strip())
    attendre_la_nouvelle(comment)
