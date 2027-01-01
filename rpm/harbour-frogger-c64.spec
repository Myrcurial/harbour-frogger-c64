# Pure QML run by sailfish-qml, so one noarch package fits Sailfish phones.
# Build with ./build.sh

%define _binary_payload w9.gzdio
%define _source_payload w9.gzdio
%define _build_id_links none
%define __os_install_post %{nil}
# rpm >= 6 stamps rpmlib(LargeFiles), which Sailfish's rpm 4.x cannot provide
# and the phone then refuses the package with a generic install error.
# Building in format-4 mode keeps the classic rpmlib deps the device accepts.
%define _rpmformat 4

Name:       harbour-frogger-c64
Summary:    Retro C64-style Frogger
Version:    0.1.3
Release:    1
License:    MIT and OFL-1.1
URL:        https://github.com/Myrcurial/harbour-frogger-c64
BuildArch:  noarch
AutoReqProv: no
Requires:   sailfishsilica-qt5 >= 0.10.9
Requires:   libsailfishapp-launcher
Requires:   nemo-qml-plugin-configuration-qt5
Requires:   qt5-qtdeclarative-import-multimedia

%description
Frogger with an 8-bit home computer look and keypad controls for the
Commodore Callback 8020. Hop the frog across a highway of traffic and a
river of drifting logs to the home slots; each hop commits, and clearing
every home advances to a faster level.

%install
mkdir -p %{buildroot}%{_datadir}/%{name}
cp -r %{_srcdir}/qml %{buildroot}%{_datadir}/%{name}/qml
mkdir -p %{buildroot}%{_datadir}/applications
install -m 644 %{_srcdir}/%{name}.desktop %{buildroot}%{_datadir}/applications/%{name}.desktop
for size in 86 108 128 172; do
    mkdir -p %{buildroot}%{_datadir}/icons/hicolor/${size}x${size}/apps
    install -m 644 %{_srcdir}/icons/$size.png \
        %{buildroot}%{_datadir}/icons/hicolor/${size}x${size}/apps/%{name}.png
done

%files
%defattr(644,root,root,755)
%{_datadir}/%{name}
%{_datadir}/applications/%{name}.desktop
%{_datadir}/icons/hicolor/*/apps/%{name}.png