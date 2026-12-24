{
  lib,
  stdenvNoCC,
  fetchzip,
}:

stdenvNoCC.mkDerivation {
  pname = "openclaw-app";
  version = "2026.12.19";

  src = fetchzip {
    url = "https://github.com/openclaw/openclaw/releases/download/v2026.12.19/OpenClaw-2026.12.19.zip";
    hash = "sha256-nqhnUbBKaU07dEMTPj5xEzpvqW5WjYnb+lUPh65PHHg=";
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
