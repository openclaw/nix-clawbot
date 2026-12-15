{
  lib,
  stdenvNoCC,
  fetchzip,
}:

stdenvNoCC.mkDerivation {
  pname = "openclaw-app";
  version = "2026.12.12";

  src = fetchzip {
    url = "https://github.com/openclaw/openclaw/releases/download/v2026.12.12/OpenClaw-2026.12.12.zip";
    hash = "sha256-BHxsH88w0w3BRl2i0UvU3dE2+MoZHal5DNICYOZcO1g=";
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
