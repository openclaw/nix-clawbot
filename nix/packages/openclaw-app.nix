{
  lib,
  stdenvNoCC,
  fetchzip,
}:

stdenvNoCC.mkDerivation {
  pname = "openclaw-app";
  version = "2026.12.16";

  src = fetchzip {
    url = "https://github.com/openclaw/openclaw/releases/download/v2026.12.16/OpenClaw-2026.12.16.zip";
    hash = "sha256-oQk5nq10j09AfNx5ldK9KQRTTYzMbwB23+ydyG9p7i4=";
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
