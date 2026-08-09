#!/usr/bin/env bash
#
# pswd-manager installer for Debian / Ubuntu
# ------------------------------------------
# Usage:
#   curl -fsSL https://raw.githubusercontent.com/Krish-Kamani/pswd-manager/main/install.sh | bash
#
# Always installs the LATEST GitHub release. No version is hardcoded.
#
set -euo pipefail

PREFIX="[pswd-manager]"
REPO="Krish-Kamani/pswd-manager"
API_URL="https://api.github.com/repos/${REPO}/releases/latest"
RELEASE_URL="https://github.com/${REPO}/releases/latest"
DOWNLOAD_BASE="https://github.com/${REPO}/releases/download"

WORK_DIR=""
DEB_URL=""
DEB_DIGEST=""

log()  { printf '%s %s\n' "$PREFIX" "$*"; }
die()  { printf '%s ERROR: %s\n' "$PREFIX" "$*" >&2; exit 1; }
warn() { printf '%s WARNING: %s\n' "$PREFIX" "$*" >&2; }

cleanup() {
  if [ -n "${WORK_DIR}" ] && [ -d "${WORK_DIR}" ]; then
    rm -rf "${WORK_DIR}" >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT INT TERM

# ---------------------------------------------------------------------------
# 1. Operating system
# ---------------------------------------------------------------------------
log "Detecting operating system..."
if [ "$(uname -s 2>/dev/null || echo unknown)" != "Linux" ]; then
  die "Unsupported operating system: $(uname -s). This installer supports Debian and Ubuntu on Linux only."
fi

# ---------------------------------------------------------------------------
# 2. Distribution
# ---------------------------------------------------------------------------
DISTRO=""
if [ -r /etc/os-release ]; then
  # shellcheck disable=SC1091
  . /etc/os-release
fi
case "${ID:-}" in
  debian|ubuntu) DISTRO="${ID}" ;;
  *)
    case "${ID_LIKE:-}" in
      *debian*) DISTRO="debian" ;;
      *ubuntu*) DISTRO="ubuntu" ;;
      *) die "Unsupported distribution${ID:+: ${ID}}. This installer supports Debian and Ubuntu only." ;;
    esac
    ;;
esac
log "Detected ${DISTRO} (${PRETTY_NAME:-${ID:-unknown}})."

# ---------------------------------------------------------------------------
# 3. Architecture
# ---------------------------------------------------------------------------
log "Detecting architecture..."
MACHINE="$(uname -m 2>/dev/null || echo unknown)"
case "${MACHINE}" in
  x86_64|amd64) ARCH="amd64" ;;
  *)
    die "Unsupported architecture: ${MACHINE}
Currently pswd-manager provides x86_64 builds only."
    ;;
esac
log "Detected x86_64 (${ARCH})."

# ---------------------------------------------------------------------------
# 4. Required tools
# ---------------------------------------------------------------------------
HAVE_CURL=0
HAVE_WGET=0
command -v curl >/dev/null 2>&1 && HAVE_CURL=1
command -v wget >/dev/null 2>&1 && HAVE_WGET=1
command -v sudo >/dev/null 2>&1 || die "sudo is required but was not found. Install sudo and re-run."
command -v dpkg >/dev/null 2>&1 || die "dpkg is required but was not found. This does not look like a Debian/Ubuntu system."
if [ "${HAVE_CURL}" -ne 1 ] && [ "${HAVE_WGET}" -ne 1 ]; then
  die "curl or wget is required to download the installer."
fi

http_get() {
  # Print the response body of an HTTP GET (HTTPS only).
  if [ "${HAVE_CURL}" -eq 1 ]; then
    curl -fsSL --connect-timeout 15 --retry 2 "$1"
  else
    wget -qO- --timeout 20 "$1"
  fi
}

http_head_location() {
  # Resolve a redirect chain and print the final Location header (HTTPS only).
  if [ "${HAVE_CURL}" -eq 1 ]; then
    curl -fsSI --connect-timeout 15 --retry 2 "$1" | tr -d '\r' | sed -n 's/^[Ll]ocation:[[:space:]]*//p' | tail -n 1
  else
    wget -qS --spider --timeout 20 "$1" 2>&1 | grep -iE '^[[:space:]]*Location:' | sed 's/^[[:space:]]*[Ll]ocation:[[:space:]]*//' | tr -d '\r' | tail -n 1
  fi
}

download_file() {
  # $1 = URL (https only), $2 = output file
  if [ "${HAVE_CURL}" -eq 1 ]; then
    curl -fSL --connect-timeout 15 --retry 3 -o "$2" "$1"
  else
    wget -q --timeout 30 -O "$2" "$1"
  fi
}

# ---------------------------------------------------------------------------
# 5. Latest release (GitHub API, with a rate-limit-proof fallback)
# ---------------------------------------------------------------------------
log "Finding latest release..."
TAG=""
API_JSON="$(http_get "${API_URL}" 2>/dev/null || true)"
if [ -n "${API_JSON}" ]; then
  TAG="$(printf '%s' "${API_JSON}" | sed -n 's/.*"tag_name"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -n 1)"
fi
if [ -z "${TAG}" ]; then
  # Fallback 1: follow the /releases/latest redirect and read the tag from the URL.
  LAST_LOCATION="$(http_head_location "${RELEASE_URL}" 2>/dev/null || true)"
  TAG="$(printf '%s' "${LAST_LOCATION}" | sed -n 's|.*/tag/\([^/]*\)/.*|\1|p; s|.*/tag/\([^/]*\)$|\1|p' | head -n 1)"
fi
if [ -z "${TAG}" ]; then
  die "Could not determine the latest release from ${RELEASE_URL}. Check your internet connection and try again."
fi
case "${TAG}" in
  v[0-9]*.[0-9]*.[0-9]*) : ;;
  *) die "Unexpected release tag from GitHub: ${TAG}" ;;
esac
log "Latest version: ${TAG}"

# ---------------------------------------------------------------------------
# 6. Pick the matching .deb asset (amd64)
# ---------------------------------------------------------------------------
if [ -n "${API_JSON}" ]; then
  DEB_URL="$(printf '%s' "${API_JSON}" \
    | grep -o '"browser_download_url"[[:space:]]*:[[:space:]]*"[^"]*"' \
    | sed -E 's/^"browser_download_url"[[:space:]]*:[[:space:]]*"//; s/"$//' \
    | grep -E '\.deb$' \
    | head -n 1 || true)"
  # Pair the digest that belongs to the same asset block as the .deb URL.
  if [ -n "${DEB_URL}" ]; then
    DEB_DIGEST="$(printf '%s' "${API_JSON}" | awk -v url="${DEB_URL}" '
      {
        line = $0
        if (match(line, /"sha256:[0-9a-f]{64}"/) > 0) {
          last_digest = substr(line, RSTART + 8, 64)
        }
        if (index(line, "\"browser_download_url\"") > 0 && index(line, url) > 0) {
          print last_digest
          exit
        }
      }' | head -n 1 || true)"
  fi
fi
if [ -z "${DEB_URL}" ]; then
  # Fallback 2: scrape the release's asset list (no API rate limits).
  ASSET_PAGE="$(http_get "https://github.com/${REPO}/releases/expanded_assets/${TAG}" 2>/dev/null || true)"
  DEB_URL="$(printf '%s' "${ASSET_PAGE}" | grep -oE 'href="[^"]*\.deb"' | sed 's/^href="//; s/"$//' | head -n 1 || true)"
  if [ -n "${DEB_URL}" ]; then
    case "${DEB_URL}" in
      https://github.com/*) : ;;
      /*) DEB_URL="https://github.com${DEB_URL}" ;;
      *) DEB_URL="" ;;
    esac
  fi
fi

if [ -z "${DEB_URL}" ]; then
  die "No .deb (amd64) asset found in release ${TAG}. This release may not have Linux packages yet."
fi
# Security: only accept assets hosted by the official repository.
case "${DEB_URL}" in
  "${DOWNLOAD_BASE}"/*) : ;;
  *)
    die "Refusing to download from an unexpected source: ${DEB_URL}"
    ;;
esac

# ---------------------------------------------------------------------------
# 7. Download
# ---------------------------------------------------------------------------
log "Downloading installer..."
WORK_DIR="$(mktemp -d "${TMPDIR:-/tmp}/pswd-manager.XXXXXX")"
DEB_FILE="${WORK_DIR}/pswd-manager.deb"
if ! download_file "${DEB_URL}" "${DEB_FILE}"; then
  die "Download failed: ${DEB_URL}"
fi
if [ ! -s "${DEB_FILE}" ]; then
  die "Downloaded file is empty or missing."
fi
if [ -n "${DEB_DIGEST}" ]; then
  ACTUAL="$(sha256sum "${DEB_FILE}" | awk '{print $1}')"
  if [ "${ACTUAL}" != "${DEB_DIGEST}" ]; then
    die "Checksum verification failed (expected sha256 ${DEB_DIGEST}, got ${ACTUAL}). Aborting for safety."
  fi
  log "Download verified (sha256 ${DEB_DIGEST})."
else
  # No digest available: make sure the file is a valid Debian package.
  dpkg-deb --info "${DEB_FILE}" >/dev/null 2>&1 || die "Downloaded file is not a valid Debian package."
  log "Downloaded file verified as a Debian package."
fi

# ---------------------------------------------------------------------------
# 8. Install
# ---------------------------------------------------------------------------
log "Installing ${TAG} (this needs sudo)..."
PKG_NAME="$(dpkg-deb -f "${DEB_FILE}" Package 2>/dev/null || echo pswd-manager)"
if command -v apt-get >/dev/null 2>&1; then
  if ! sudo -E env DEBIAN_FRONTEND=noninteractive apt-get install -y "${DEB_FILE}"; then
    die "Package installation failed (apt-get). Run 'sudo apt-get install -f -y' and retry, or install ${DEB_FILE} manually."
  fi
else
  if ! sudo dpkg -i "${DEB_FILE}"; then
    die "Package installation failed (dpkg -i). Run 'sudo apt-get install -f -y' to resolve dependencies and retry."
  fi
  sudo apt-get -f install -y || true
fi

# ---------------------------------------------------------------------------
# 9. Verify + success
# ---------------------------------------------------------------------------
INSTALLED="$(dpkg -s "${PKG_NAME}" 2>/dev/null | sed -n 's/^Status:[[:space:]]*//p' || true)"
case "${INSTALLED}" in
  "install ok installed"|"install ok half-configured"*)
    BIN="$(dpkg -L "${PKG_NAME}" 2>/dev/null | grep -E '/usr/(local/)?bin/[^/]+$' | head -n 1 || true)"
    if [ -n "${BIN}" ]; then
      log "Installation completed successfully. You can run it with: ${BIN}"
    else
      log "Installation completed successfully."
    fi
    ;;
  *)
    die "Installation may have failed (dpkg status: ${INSTALLED:-unknown}). Run 'sudo apt-get install -f -y' and retry."
    ;;
esac

log "Temporary files removed."
log "Done."
