# Qubit CLI — Homebrew Formula
# Reference: hermes-agent/packaging/homebrew/hermes-agent.rb
# HERMES_MANAGED=homebrew pattern adapted to QUBIT_MANAGED=homebrew

class Qubit < Formula
  desc "Multi-modal AI super-agent — local IDE control + multi-channel orchestration"
  homepage "https://www.qubitcalculus.com"
  version "0.1.0"

  on_macos do
    if Hardware::CPU.arm?
      url "https://github.com/qubit-ai/qubit/releases/download/v#{version}/qubit-#{version}-darwin-arm64.tar.gz"
      sha256 "PLACEHOLDER_SHA256_DARWIN_ARM64"
    else
      url "https://github.com/qubit-ai/qubit/releases/download/v#{version}/qubit-#{version}-darwin-x64.tar.gz"
      sha256 "PLACEHOLDER_SHA256_DARWIN_X64"
    end
  end

  on_linux do
    url "https://github.com/qubit-ai/qubit/releases/download/v#{version}/qubit-#{version}-linux-x64.tar.gz"
    sha256 "PLACEHOLDER_SHA256_LINUX_X64"
  end

  def install
    bin.install "qubit"
  end

  def post_install
    # Set managed flag so Qubit defers updates to Homebrew
    ENV["QUBIT_MANAGED"] = "homebrew"
  end

  def caveats
    <<~EOS
      Qubit has been installed. Run `qubit --help` to get started.

      Auto-updates are deferred to Homebrew. Run `brew upgrade qubit` to update.
      To enable Qubit's built-in OTA updates instead, unset QUBIT_MANAGED:
        export QUBIT_MANAGED=
    EOS
  end

  test do
    assert_match "qubit", shell_output("#{bin}/qubit --version")
  end
end
