// MENÚ LATERAL
const paginaDeclarada = document.body.dataset.menu;
const paginaArchivo = decodeURIComponent(location.pathname.split(/[\\/]/).pop()).toLowerCase();
const paginaActual = (paginaDeclarada || paginaArchivo).toLowerCase();

document.addEventListener("DOMContentLoaded", function () {
    let menuLateral = document.getElementById("menu-lateral");
    if (!menuLateral) {
        menuLateral = document.createElement("aside");
        menuLateral.id = "menu-lateral";
        document.body.appendChild(menuLateral);
    }

    let botonMenu = document.getElementById("boton-menu");
    if (!botonMenu) {
        const header = document.querySelector("#barra-superior, #barra-superior-simple");
        const headerContent = header && header.firstElementChild;
        if (headerContent) {
            botonMenu = document.createElement("button");
            botonMenu.type = "button";
            botonMenu.id = "boton-menu";
            botonMenu.setAttribute("aria-controls", "menu-lateral");
            botonMenu.setAttribute("aria-expanded", "false");
            botonMenu.setAttribute("aria-label", "Abrir menú de navegación");
            botonMenu.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 6H20M4 18H20M4 12H20" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
            headerContent.insertBefore(botonMenu, headerContent.firstChild);
        }
    }

    menuLateral.innerHTML =
        '<div id="zona_marca">' +
            '<div id="logo"><figure><img src="logo/simbolo_micaja+.png" alt="Logo MiCaja+"></figure></div>' +
            '<div id="texto_marca"><h2>MiCaja+</h2><p>Gestión Contable</p></div>' +
        '</div>' +
        '<nav id="role_navegacion_interfacesdashboard_principal_1" aria-label="Menú principal">' +
            '<p>MENÚ PRINCIPAL</p>' +
            '<ul>' +
                '<li id="role_opc-activadashboard_principal_2" class="opcion-menu">' +
                    '<a href="dashboard_empresa.html" id="dashboard-empresas" class="enlace-principal"><span>Empresas</span></a>' +
                    '<ul id="submenu-empresa" class="submenu">' +
                        '<li><a href="informacion_empresa.html" id="info_empresa"><span>Información de empresa</span></a></li>' +
                        '<li><a href="dashboard_principal.html" id="cambiar_empresa"><span>Cambiar de Empresa</span></a></li>' +
                        '<li><a href="servicios_producto.html" id="servicios_producto"><span>Servicios y productos</span></a></li>' +
                    '</ul>' +
                '</li>' +
                '<li id="role_opc-activadashboard_ventas_1" class="opcion-menu">' +
                    '<a href="ventas.html" id="dashboard-ventas" class="enlace-principal"><span>Ventas</span></a>' +
                    '<ul id="submenu-ventas" class="submenu">' +
                        '<li><a href="clientes.html" id="clientes"><span>Clientes</span></a></li>' +
                    '</ul>' +
                '</li>' +
            '</ul>' +
        '</nav>';

    const opciones = menuLateral.querySelectorAll("li.opcion-menu");
    opciones.forEach(function (opcion) {
        opcion.querySelector(".enlace-principal").addEventListener("click", function (evento) {
            evento.preventDefault();
            const yaEstabaAbierta = opcion.classList.contains("abierta");
            opciones.forEach(function (otra) {
                otra.classList.remove("abierta");
            });
            if (!yaEstabaAbierta) opcion.classList.add("abierta");
        });
    });

    let enlaceActivoId = null;
    let opcionActivaId = null;
    if (/^(clientes|detalle_cliente|añadir_cliente)\.html/.test(paginaActual)) {
        enlaceActivoId = "clientes";
        opcionActivaId = "role_opc-activadashboard_ventas_1";
    } else if (/^(ventas|facturas|añadir_venta)\.html/.test(paginaActual)) {
        opcionActivaId = "role_opc-activadashboard_ventas_1";
    }

    if (opcionActivaId) {
        opciones.forEach(function (opcion) {
            opcion.classList.remove("opcion-activa", "abierta");
        });
        const opcionActiva = document.getElementById(opcionActivaId);
        if (opcionActiva) opcionActiva.classList.add("opcion-activa", "abierta");
    }

    menuLateral.querySelectorAll("ul.submenu a").forEach(function (enlace) {
        const destino = enlace.getAttribute("href").split("/").pop().toLowerCase();
        if (destino === paginaActual || enlace.id === enlaceActivoId) {
            enlace.classList.add("enlace-activo");
            enlace.closest("li.opcion-menu").classList.add("opcion-activa", "abierta");
        }
    });

    if (botonMenu) {
        botonMenu.addEventListener("click", function () {
            const abierto = document.body.classList.toggle("menu-abierto");
            botonMenu.setAttribute("aria-expanded", String(abierto));
            botonMenu.setAttribute("aria-label", abierto ? "Cerrar menú de navegación" : "Abrir menú de navegación");
        });

        document.addEventListener("click", function (evento) {
            if (!menuLateral.contains(evento.target) && !botonMenu.contains(evento.target)) {
                document.body.classList.remove("menu-abierto");
                botonMenu.setAttribute("aria-expanded", "false");
                botonMenu.setAttribute("aria-label", "Abrir menú de navegación");
            }
        });

        document.addEventListener("keydown", function (evento) {
            if (evento.key === "Escape") {
                document.body.classList.remove("menu-abierto");
                botonMenu.setAttribute("aria-expanded", "false");
                botonMenu.setAttribute("aria-label", "Abrir menú de navegación");
            }
        });

        window.addEventListener("resize", function () {
            if (window.innerWidth > 768) {
                document.body.classList.remove("menu-abierto");
                botonMenu.setAttribute("aria-expanded", "false");
            }
        });
    }
});
