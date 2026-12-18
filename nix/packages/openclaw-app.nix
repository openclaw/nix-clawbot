{
  lib,
  stdenvNoCC,
  fetchzip,
}:

stdenvNoCC.mkDerivation {
  pname = "openclaw-app";
  version = "2026.12.15";

  src = fetchzip {
    url = "https://github.com/openclaw/openclaw/releases/download/v2026.12.15/OpenClaw-2026.12.15.zip";
    hash = "sha256-eziPK87jo2yMLa/dW7TqUH+X1Xv3JscihF7NjK9JEpo=";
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
