{
  lib,
  stdenvNoCC,
  fetchurl,
  nodejs_24,
  makeWrapper,
}:
stdenvNoCC.mkDerivation (finalAttrs: {
  pname = "node-semver";
  version = "7.8.6";
  src = fetchurl {
    url = "https://registry.npmjs.org/semver/-/semver-${finalAttrs.version}.tgz";
    hash = "sha512-9lpSSU4Mly3mrtruwLs1eLK6+gzbzqeBFwRNjIjE+9LuDpWdYctrQlQ3ej1Ilgi7gknpsTRnPoLP8DpCHqHIJw==";
  };
  nativeBuildInputs = [ makeWrapper ];
  dontBuild = true;
  NODE_BIN = "${nodejs_24}/bin/node";
  installPhase = "${../scripts/node-semver-install.sh}";
  meta = {
    description = "npm semver CLI for maintainer plugin compatibility checks";
    homepage = "https://github.com/npm/node-semver";
    license = lib.licenses.isc;
    mainProgram = "node-semver";
  };
})
