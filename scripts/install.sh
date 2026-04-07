#!/usr/bin/env bash
# ─── Qubit Installer ──────────────────────────────────────────────────────────
# curl -sL https://www.qubitcalculus.com/install | bash
# Reference: openclaw/scripts/install.sh — non-interactive detection + gum UI
# Reference: hermes-agent/scripts/install.sh — SSH/HTTPS fallback

set -euo pipefail

REPO="qubit-ai/qubit"
INSTALL_DIR="${QUBIT_INSTALL_DIR:-/usr/local/bin}"
BINARY_NAME="qubit"

# ─── Detect platform ──────────────────────────────────────────────────────────
detect_platform() {
  local os arch
  os="$(uname -s | tr '[:upper:]' '[:lower:]')"
  arch="$(uname -m)"

  case "$os" in
    linux)  os="linux" ;;
    darwin) os="darwin" ;;
    *)      echo "Unsupported OS: $os" >&2; exit 1 ;;
  esac

  case "$arch" in
    x86_64|amd64) arch="x64" ;;
    arm64|aarch64) arch="arm64" ;;
    *)             echo "Unsupported architecture: $arch" >&2; exit 1 ;;
  esac

  echo "${os}-${arch}"
}

# ─── Detect if running interactively ──────────────────────────────────────────
is_interactive() {
  [[ -t 0 && -t 1 ]]
}

# ─── Get latest release version from GitHub ───────────────────────────────────
get_latest_version() {
  curl -fsSL "https://api.github.com/repos/${REPO}/releases/latest" \
    | grep '"tag_name"' \
    | head -1 \
    | sed -E 's/.*"([^"]+)".*/\1/'
}

# ─── Download and install ─────────────────────────────────────────────────────
install() {
  local platform version url checksum_url tmp_dir

  platform="$(detect_platform)"
  version="${QUBIT_VERSION:-$(get_latest_version)}"

  if [[ -z "$version" ]]; then
    echo "Error: Failed to detect latest version." >&2
    exit 1
  fi

  url="https://github.com/${REPO}/releases/download/${version}/qubit-${version}-${platform}"
  checksum_url="${url}.sha256"
  tmp_dir="$(mktemp -d)"

  echo "Installing Qubit ${version} for ${platform}..."

  # Download binary
  curl -fSL --progress-bar "$url" -o "${tmp_dir}/${BINARY_NAME}"

  # Verify checksum
  if curl -fsSL "$checksum_url" -o "${tmp_dir}/${BINARY_NAME}.sha256" 2>/dev/null; then
    echo "Verifying checksum..."
    cd "${tmp_dir}"
    if command -v sha256sum &>/dev/null; then
      echo "$(cat ${BINARY_NAME}.sha256)  ${BINARY_NAME}" | sha256sum -c - || {
        echo "Checksum verification failed!" >&2; exit 1
      }
    elif command -v shasum &>/dev/null; then
      echo "$(cat ${BINARY_NAME}.sha256)  ${BINARY_NAME}" | shasum -a 256 -c - || {
        echo "Checksum verification failed!" >&2; exit 1
      }
    fi
    cd - >/dev/null
  fi

  # Install
  chmod +x "${tmp_dir}/${BINARY_NAME}"

  if [[ -w "$INSTALL_DIR" ]]; then
    mv "${tmp_dir}/${BINARY_NAME}" "${INSTALL_DIR}/${BINARY_NAME}"
  else
    echo "Installing to ${INSTALL_DIR} (requires sudo)..."
    sudo mv "${tmp_dir}/${BINARY_NAME}" "${INSTALL_DIR}/${BINARY_NAME}"
  fi

  # Cleanup
  rm -rf "$tmp_dir"

  echo ""
  echo "Qubit ${version} installed to ${INSTALL_DIR}/${BINARY_NAME}"
  echo "Run 'qubit --help' to get started."
}

install
