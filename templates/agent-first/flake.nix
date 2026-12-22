{
  description = "OpenClaw local";

  inputs = {
    nix-openclaw.url = "github:openclaw/nix-openclaw";
    nixpkgs.follows = "nix-openclaw/nixpkgs";
    home-manager.follows = "nix-openclaw/home-manager";
  };

  outputs =
    {
      self,
      nixpkgs,
      home-manager,
      nix-openclaw,
    }:
    let
      # REPLACE: aarch64-darwin (Apple Silicon) or x86_64-linux
      system = "<system>";
      pkgs = import nixpkgs {
        inherit system;
        overlays = [ nix-openclaw.overlays.default ];
      };
    in
    {
      # REPLACE: <user> with your username (run `whoami`)
      homeConfigurations."<user>" = home-manager.lib.homeManagerConfiguration {
        inherit pkgs;
        modules = [
          nix-openclaw.homeManagerModules.openclaw
          {
            # Required for Home Manager standalone
            home.username = "<user>";
            # REPLACE: /Users/<user> on macOS or /home/<user> on Linux
            home.homeDirectory = "<homeDir>";
            home.stateVersion = "24.11";
            programs.home-manager.enable = true;

            programs.openclaw = {
              workspace.bootstrapFiles = {
                agents = ./workspace/AGENTS.md;
                soul = ./workspace/SOUL.md;
                tools = ./workspace/TOOLS.md;
                identity = ./workspace/IDENTITY.md;
                user = ./workspace/USER.md;
              };

              # Schema-typed OpenClaw config (from upstream)
              config = {
                # For native local macOS app access, use the README's shared env reference instead.
                secrets.providers.gateway = {
                  source = "file";
                  mode = "singleValue";
                  # REPLACE: absolute path to a private, regular token file outside the flake
                  path = "<gatewayTokenPath>";
                };
                gateway = {
                  mode = "local";
                  auth.token = {
                    source = "file";
                    provider = "gateway";
                    id = "value";
                  };
                };

                channels.telegram = {
                  # REPLACE: path to your bot token file
                  tokenFile = "<tokenPath>";
                  # REPLACE: your Telegram user ID (get from @userinfobot)
                  allowFrom = [ <allowFrom> ];
                  groups = {
                    "*" = {
                      requireMention = true;
                    };
                  };
                };
              };

              enable = true;
            };
          }
        ];
      };
    };
}
