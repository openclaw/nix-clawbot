{
  lib,
  stdenvNoCC,
  fetchzip,
}:

stdenvNoCC.mkDerivation {
  pname = "openclaw-app";
  version = "2026.12.14";

  src = fetchzip {
    url = "https://github.com/openclaw/openclaw/releases/download/v2026.12.14/OpenClaw-2026.12.14.zip";
    hash = "sha256-hnWD5N4vj1QEOyZvzvLm2PkX1yTdOJLA70QWzxq99s0=";
    stripRoot = false;
  };

  dontUnpack = true;
  # Shebang fixups would invalidate the signed upstream app bundle.
  dontFixup = true;

  installPhase = "${../scripts/openclaw-app-install.sh}";

  meta = with lib; {
    description = "OpenClaw macOS app bundle";
    homepage = "https://github.com/openclaw/openclaw";
    license = licenses.mit;
    platforms = platforms.darwin;
  };
}
