#!/usr/bin/env bash
#
# pswd-manager installer for Arch Linux / Arch-based systems
# ----------------------------------------------------------
# Usage:
#   curl -fsSL https://raw.githubusercontent.com/Krish-Kamani/pswd-manager/main/install-arch.sh | bash
#
# Strategy:
#   1. If the release ships a native Arch package (*.pkg.tar.zst / *.pkg.tar.xz),
#      install it directly with: sudo pacman -U
#   2. Otherwise (release only ships .deb / .rpm), a temporary PKGBUILD is
#      generated that repackages the official release asset with makepkg and
#      installs the result with: sudo pacman -U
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
ASSET_URL=""
ASSET_DIGEST=""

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
# 1. Operating system / distribution (Arch or Arch-based)
# ---------------------------------------------------------------------------
log "Detecting operating system..."
if [ "$(uname -s 2>/dev/null || echo unknown)" != "Linux" ]; then
  die "Unsupported operating system: $(uname -s). This installer supports Arch Linux and Arch-based systems only."
fi

if [ -r /etc/os-release ]; then
  # shellcheck disable=SC1091
  . /etc/os-release
fi
case " ${ID:-} ${ID_LIKE:-} " in
  *" arch "*|*" archlinux "*) : ;;
  *)
    die "Unsupported distribution${ID:+: ${ID}}. This installer supports Arch Linux and Arch-based systems only."
    ;;
esac
log "Detected ${PRETTY_NAME:-${ID:-Arch Linux}}."

# ---------------------------------------------------------------------------
# 2. Architecture
# ---------------------------------------------------------------------------
log "Detecting architecture..."
MACHINE="$(uname -m 2>/dev/null || echo unknown)"
case "${MACHINE}" in
  x86_64) : ;;
  *)
    die "Unsupported architecture: ${MACHINE}
Currently pswd-manager provides x86_64 builds only."
    ;;
esac
log "Detected x86_64."

# ---------------------------------------------------------------------------
# 3. Required tools
# ---------------------------------------------------------------------------
HAVE_CURL=0
HAVE_WGET=0
command -v curl >/dev/null 2>&1 && HAVE_CURL=1
command -v wget >/dev/null 2>&1 && HAVE_WGET=1
command -v sudo >/dev/null 2>&1 || die "sudo is required but was not found."
command -v makepkg >/dev/null 2>&1 || die "makepkg is required. Install base-devel (pacman -S --needed base-devel) and re-run."
command -v fakeroot >/dev/null 2>&1 || die "fakeroot is required. Install base-devel (pacman -S --needed base-devel) and re-run."
command -v tar >/dev/null 2>&1 || die "tar is required but was not found."
if [ "${HAVE_CURL}" -ne 1 ] && [ "${HAVE_WGET}" -ne 1 ]; then
  die "curl or wget is required to download the installer."
fi

http_get() {
  if [ "${HAVE_CURL}" -eq 1 ]; then
    curl -fsSL --connect-timeout 15 --retry 2 "$1"
  else
    wget -qO- --timeout 20 "$1"
  fi
}

http_head_location() {
  if [ "${HAVE_CURL}" -eq 1 ]; then
    curl -fsSI --connect-timeout 15 --retry 2 "$1" | tr -d '\r' | sed -n 's/^[Ll]ocation:[[:space:]]*//p' | tail -n 1
  else
    wget -qS --spider --timeout 20 "$1" 2>&1 | grep -iE '^[[:space:]]*Location:' | sed 's/^[[:space:]]*[Ll]ocation:[[:space:]]*//' | tr -d '\r' | tail -n 1
  fi
}

download_file() {
  if [ "${HAVE_CURL}" -eq 1 ]; then
    curl -fSL --connect-timeout 15 --retry 3 -o "$2" "$1"
  else
    wget -q --timeout 30 -O "$2" "$1"
  fi
}

# ---------------------------------------------------------------------------
# 4. Latest release (GitHub API, with a rate-limit-proof fallback)
# ---------------------------------------------------------------------------
log "Finding latest release..."
TAG=""
API_JSON="$(http_get "${API_URL}" 2>/dev/null || true)"
if [ -n "${API_JSON}" ]; then
  TAG="$(printf '%s' "${API_JSON}" | sed -n 's/.*"tag_name"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -n 1)"
fi
if [ -z "${TAG}" ]; then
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
# 5. Pick the best asset for Arch
#    Preference: native Arch package > .deb > .rpm
# ---------------------------------------------------------------------------
# Fetches the first asset matching a given extension. Outputs:
#   $2 = asset URL (absolute https://github.com/...), $3 = sha256 digest (API only, may be empty)
pick_asset() {
  local json="${1:-}" ext="$2" _url="" _digest=""
  local _urlvar="$3" _digestvar="$4"
  if [ -n "${json}" ]; then
    _url="$(printf '%s' "${json}" \
      | grep -o '"browser_download_url"[[:space:]]*:[[:space:]]*"[^"]*"' \
      | sed -E 's/^"browser_download_url"[[:space:]]*:[[:space:]]*"//; s/"$//' \
      | grep -E "\.${ext}\$" \
      | head -n 1 || true)"
    if [ -n "${_url}" ]; then
      _digest="$(printf '%s' "${json}" | awk -v url="${_url}" '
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
  if [ -z "${_url}" ]; then
    local page
    page="$(http_get "https://github.com/${REPO}/releases/expanded_assets/${TAG}" 2>/dev/null || true)"
    _url="$(printf '%s' "${page}" \
      | grep -oE "href=\"[^\"]*\.${ext}\"" \
      | sed 's/^href="//; s/"$//' \
      | head -n 1 || true)"
    if [ -n "${_url}" ]; then
      case "${_url}" in
        https://github.com/*) : ;;
        /*) _url="https://github.com${_url}" ;;
        *) _url="" ;;
      esac
    fi
  fi
  eval "${_urlvar}=\"\${_url}\""
  eval "${_digestvar}=\"\${_digest}\""
}

for EXT in pkg.tar.zst pkg.tar.xz deb rpm; do
  ASSET_URL=""
  ASSET_DIGEST=""
  pick_asset "${API_JSON}" "${EXT}" ASSET_URL ASSET_DIGEST
  [ -n "${ASSET_URL}" ] && break
done

if [ -z "${ASSET_URL}" ]; then
  die "No installable asset (.deb / .rpm / .pkg.tar.*) found in release ${TAG}."
fi
# Security: only accept assets hosted by the official repository.
case "${ASSET_URL}" in
  "${DOWNLOAD_BASE}"/*) : ;;
  *) die "Refusing to download from an unexpected source: ${ASSET_URL}" ;;
esac

ASSET_NAME="${ASSET_URL##*/}"
case "${ASSET_NAME}" in
  *.pkg.tar.zst|*.pkg.tar.xz) ASSET_KIND="arch-native" ;;
  *.deb) ASSET_KIND="deb" ;;
  *.rpm) ASSET_KIND="rpm" ;;
  *) ASSET_KIND="unknown" ;;
esac

# ---------------------------------------------------------------------------
# 6. Download + verify
# ---------------------------------------------------------------------------
log "Downloading ${ASSET_NAME}..."
WORK_DIR="$(mktemp -d "${TMPDIR:-/tmp}/pswd-manager.XXXXXX")"
ASSET_FILE="${WORK_DIR}/${ASSET_NAME}"
if ! download_file "${ASSET_URL}" "${ASSET_FILE}"; then
  die "Download failed: ${ASSET_URL}"
fi
if [ ! -s "${ASSET_FILE}" ]; then
  die "Downloaded file is empty or missing."
fi
if [ -n "${ASSET_DIGEST}" ]; then
  ACTUAL="$(sha256sum "${ASSET_FILE}" | awk '{print $1}')"
  if [ "${ACTUAL}" != "${ASSET_DIGEST}" ]; then
    die "Checksum verification failed (expected sha256 ${ASSET_DIGEST}, got ${ACTUAL}). Aborting for safety."
  fi
  log "Download verified (sha256 ${ASSET_DIGEST})."
else
  log "Downloaded file present (no API digest available to cross-check)."
fi

# ---------------------------------------------------------------------------
# 7. Install
# ---------------------------------------------------------------------------
install_native() {
  # A native Arch package shipped by the release itself.
  log "Installing ${TAG} with pacman (this needs sudo)..."
  if ! sudo pacman -U --noconfirm "${ASSET_FILE}"; then
    die "pacman failed to install the package. Check the output above and try again."
  fi
  log "Installation completed successfully."
}

# Map a Debian package name to the equivalent Arch package name.
map_deb_dep() {
  case "$1" in
    libwebkit2gtk-4.1-0)        echo "webkit2gtk-4.1" ;;
    libwebkit2gtk-4.0-37)       echo "webkit2gtk" ;;
    libgtk-3-0|libgtk-3.0-0)    echo "gtk3" ;;
    libayatana-appindicator3-1) echo "libayatana-appindicator" ;;
    libappindicator3-1)         echo "libappindicator-gtk3" ;;
    librsvg2-2)                 echo "librsvg" ;;
    libglib2.0-0)               echo "glib2" ;;
    libc6)                      echo "glibc" ;;
    libgcc-s1|libgcc1)          echo "gcc-libs" ;;
    libx11-6)                   echo "libx11" ;;
    libxdo3)                    echo "xdotool" ;;
    libjavascriptcoregtk-4.1-0) echo "javascriptcoregtk-4.1" ;;
    libsoup-3.0-0)              echo "libsoup3" ;;
    libsoup2.4-1)               echo "libsoup" ;;
    *)                          echo "$1" ;;
  esac
}

# Print the contents of a member (control/data tar) inside a .deb to stdout,
# using the right decompressor for the archive's compression.
deb_member_cat() {
  local deb="$1" prefix="$2" member flags
  member="$(ar t "${deb}" 2>/dev/null | grep "^${prefix}\\.tar" | head -n 1 || true)"
  [ -n "${member}" ] || return 1
  case "${member}" in
    *.gz)  flags="-xz" ;;
    *.xz)  flags="-xJ" ;;
    *.zst) flags="--zstd -x" ;;
    *)     flags="-x" ;;
  esac
  ar p "${deb}" "${member}" 2>/dev/null | tar ${flags} -f - -O control 2>/dev/null
}

# Extract the runtime dependencies of a .deb and print them as Arch package names.
deps_from_deb() {
  local deb="$1" control_line entry name deps=""
  control_line="$(deb_member_cat "${deb}" control | sed -n 's/^Depends:[[:space:]]*//p' | tr -d '\n' || true)"
  [ -n "${control_line}" ] || return 0
  for entry in $(printf '%s' "${control_line}" | tr ',' '\n' | sed -e 's/([^)]*)//g' -e 's/[[:space:]]//g'); do
    [ -n "${entry}" ] || continue
    name="$(map_deb_dep "${entry}")"
    if [ "${name}" != "${entry}" ]; then
      deps="${deps} '${name}'"
    else
      warn "No Arch equivalent known for Debian dependency '${entry}'; adding it as-is. If pacman rejects it, run: sudo pacman -S --needed <package>"
      deps="${deps} '${entry}'"
    fi
  done
  printf '%s' "${deps}"
}

install_via_pkgbuild() {
  # $1 = downloaded asset, $2 = kind (deb | rpm)
  local asset="$1" kind="$2" version="${TAG#v}" deps="" sha=""

  log "Building an Arch package from the official release asset (makepkg)..."
  if [ "$(id -u)" -eq 0 ]; then
    die "makepkg cannot run as root. Re-run this installer as a normal (non-root) user with sudo privileges."
  fi
  command -v ar >/dev/null 2>&1 || die "ar (binutils) is required to repackage the release asset."
  if [ "${kind}" = "rpm" ]; then
    command -v rpm2cpio >/dev/null 2>&1 || die "rpm2cpio is required to repackage the .rpm asset. Install it (pacman -S rpm-tools) and re-run, or use the .deb release asset."
  fi

  if [ "${kind}" = "deb" ]; then
    deps="$(deps_from_deb "${asset}" || true)"
  else
    # The .rpm metadata does not carry clean Arch package names; use the
    # runtime deps this project actually ships with (Tauri v2 on Linux).
    warn "Using the standard Tauri v2 runtime dependencies for the .rpm asset."
    deps="'webkit2gtk-4.1' 'gtk3'"
  fi

  sha="$(sha256sum "${asset}" | awk '{print $1}')"

  cat > "${WORK_DIR}/PKGBUILD" <<EOF
# Maintainer: pswd-manager automatic installer
# This PKGBUILD is generated on the fly. It repackages the official
# release asset from https://github.com/${REPO} into a native Arch package.
pkgname=pswd-manager
pkgver=${version}
pkgrel=1
pkgdesc="PSWD Manager - a local-first, end-to-end encrypted password manager"
arch=('x86_64')
url="https://github.com/${REPO}"
license=('MIT')
depends=(${deps})
source=('${ASSET_NAME}')
sha256sums=('${sha}')
noextract=('${ASSET_NAME}')

package() {
  cd "\${srcdir}"
  local member flags
  member="\$(ar t '${ASSET_NAME}' | grep '^data\\.tar\\.' | head -n 1)"
  [ -n "\${member}" ] || return 1
  case "\${member}" in
    *.gz)  flags="-xz" ;;
    *.xz)  flags="-xJ" ;;
    *.zst) flags="--zstd" ;;
    *)     flags="-x" ;;
  esac
  ar p '${ASSET_NAME}' "\${member}" | tar \${flags} -f - -C "\${pkgdir}"
}
EOF

  if [ "${kind}" = "rpm" ]; then
    cat >> "${WORK_DIR}/PKGBUILD" <<'EOF'

package() {
  cd "${srcdir}"
  rpm2cpio "${ASSET_NAME}" | cpio -idmu --quiet -D "${pkgdir}" 2>/dev/null || true
}
EOF
  fi

  ( cd "${WORK_DIR}" && makepkg -f )
  local built
  built="$(ls "${WORK_DIR}"/pswd-manager-*.pkg.tar.* 2>/dev/null | head -n 1 || true)"
  if [ -z "${built}" ]; then
    die "makepkg did not produce a package. Check the output above for details."
  fi

  log "Installing ${TAG} with pacman (this needs sudo)..."
  if ! sudo pacman -U --noconfirm "${built}"; then
    die "pacman failed to install the built package. Check the output above and try again."
  fi
  log "Installation completed successfully."
}

case "${ASSET_KIND}" in
  arch-native) install_native ;;
  deb|rpm)     install_via_pkgbuild "${ASSET_FILE}" "${ASSET_KIND}" ;;
  *)
    die "Unsupported asset type for Arch: ${ASSET_NAME}"
    ;;
esac

log "Temporary files removed."
log "Done."
