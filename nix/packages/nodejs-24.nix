{
  lib,
  stdenv,
  stdenvNoCC,
  fetchurl,
  autoPatchelfHook,
  bash,
  testers,
  nodejs_24,
}:

# Keep the fallback private until the consumer's Nixpkgs has the required patch.
if lib.versionAtLeast nodejs_24.version "24.24.0" then
  nodejs_24
else
  let
    platform =
      {
        aarch64-darwin = {
          archive = "darwin-arm64";
          hash = "b44dda7ea8b483f634fc68905757ce3f75f20a52467d748a12dfc364eb605960";
        };
        x86_64-linux = {
          archive = "linux-x64";
          hash = "e18f625c59096773a08eabc889e41a9b44a265478ca3ad36441b66f8216dde17";
        };
      }
      .${stdenvNoCC.hostPlatform.system}
        or (throw "Unsupported OpenClaw Node platform ${stdenvNoCC.hostPlatform.system}");
  in
  stdenvNoCC.mkDerivation (finalAttrs: {
    pname = "nodejs";
    version = "24.24.0";
    src = fetchurl {
      url = "https://nodejs.org/dist/v${finalAttrs.version}/node-v${finalAttrs.version}-${platform.archive}.tar.xz";
      sha256 = platform.hash;
    };
    nativeBuildInputs = lib.optionals stdenv.hostPlatform.isLinux [ autoPatchelfHook ];
    # patchelf 0.19.2 sorting makes the official Node ELF crash before startup.
    # Preserve its program-header order while replacing the loader and RPATH.
    patchelfFlags = lib.optionals stdenv.hostPlatform.isLinux [ "--no-sort" ];
    buildInputs = lib.optionals stdenv.hostPlatform.isLinux [ stdenv.cc.cc.lib ];
    dontConfigure = true;
    dontBuild = true;
    dontStrip = true;
    dontPatchShebangs = true;
    installPhase = "${bash}/bin/bash ${../scripts/install-node-runtime.sh}";
    env = {
      NODE_RUNTIME_CHECK = "${../scripts/check-node-runtime.mjs}";
      STDENV_SETUP = "${stdenvNoCC}/setup";
    };
    doInstallCheck = true;
    installCheckPhase = "${bash}/bin/bash ${../scripts/check-installed-node-runtime.sh}";
    passthru = {
      inherit (nodejs_24) python;
      npm = finalAttrs.finalPackage;
      tests.version = testers.testVersion {
        package = finalAttrs.finalPackage;
        version = "v${finalAttrs.version}";
      };
    };
    meta = nodejs_24.meta // {
      platforms = [
        "x86_64-linux"
        "aarch64-darwin"
      ];
    };
  })
