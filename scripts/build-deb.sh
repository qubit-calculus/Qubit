#!/usr/bin/env bash
# Build .deb package from compiled binary
set -euo pipefail

VERSION="${1:-0.1.0}"
ARCH="${2:-amd64}"
PKG_NAME="qubit_${VERSION}_${ARCH}"
BUILD_DIR="dist/deb/${PKG_NAME}"

echo "Building .deb package: ${PKG_NAME}.deb"

# Create directory structure
mkdir -p "${BUILD_DIR}/DEBIAN"
mkdir -p "${BUILD_DIR}/usr/local/bin"

# Copy control files
cp packaging/debian/control "${BUILD_DIR}/DEBIAN/control"
cp packaging/debian/postinst "${BUILD_DIR}/DEBIAN/postinst"
cp packaging/debian/prerm "${BUILD_DIR}/DEBIAN/prerm"
chmod 755 "${BUILD_DIR}/DEBIAN/postinst" "${BUILD_DIR}/DEBIAN/prerm"

# Update version in control file
sed -i "s/^Version:.*/Version: ${VERSION}/" "${BUILD_DIR}/DEBIAN/control"
sed -i "s/^Architecture:.*/Architecture: ${ARCH}/" "${BUILD_DIR}/DEBIAN/control"

# Copy binary
cp "dist/qubit-${VERSION}-linux-x64" "${BUILD_DIR}/usr/local/bin/qubit"
chmod 755 "${BUILD_DIR}/usr/local/bin/qubit"

# Build package
dpkg-deb --build "${BUILD_DIR}" "dist/${PKG_NAME}.deb"

echo "Package built: dist/${PKG_NAME}.deb"
