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
        return
    if "Dolos" in m[1]:
        photo("plantage")
        sys.exit(f"L'application est en panne : {m[0]}")
    print("Fenêtre du système écartée :", m[1])
    bouton = zone(xml, "Wait") or zone(xml, "Close app")
    if bouton:
        adb("shell", "input", "tap", *map(str, bouton))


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


def saisir(nom):
    """Tape un prénom et ne valide que s'il est arrivé entier : le clavier simulé perd parfois des lettres."""
    for _ in range(4):
        adb("shell", "input", "text", nom)
        time.sleep(1.5)
        if champs()[-1:] == [nom]:
            adb("shell", "input", "keyevent", "66")
            for _ in range(10):
                if champs()[-2:] == [nom, ""]:
                    return
                time.sleep(1)
            break
        adb("shell", "input", "keyevent", "123", *["67"] * 20)  # fin du champ, puis tout effacer
        time.sleep(1.5)
    photo("echec")
    sys.exit(f"Impossible de saisir {nom}")


def photo(nom):
    (CAPTURES / f"{nom}.png").write_bytes(adb("exec-out", "screencap", "-p"))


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
adb("shell", "input", "keyevent", "4")
trouver("Reprendre la partie")
adb("shell", "input", "keyevent", "4")
time.sleep(3)
devant = adb("shell", "dumpsys", "activity", "activities").decode("utf-8", "replace")
if re.search(r"topResumedActivity=.*" + re.escape(PAQUET), devant):
    sys.exit("Le bouton retour ne sort pas de l'application depuis l'accueil")
print("Partie jouée, reprise après fermeture, sortie par le bouton retour.")
