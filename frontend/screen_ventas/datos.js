(function () {
    "use strict";

    const keys = {
        clients: "screenVentas.clients.v2",
        items: "screenVentas.items.v2",
        sales: "screenVentas.sales.v2"
    };

    const seedClients = [];

    const seedItems = [];

    const seedSales = [];

    function readCollection(collection, seed) {
        const saved = localStorage.getItem(keys[collection]);
        if (saved === null) {
            localStorage.setItem(keys[collection], JSON.stringify(seed));
            return seed.slice();
        }
        try {
            const value = JSON.parse(saved);
            if (!Array.isArray(value)) throw new Error("El formato almacenado no es una lista.");
            return value;
        } catch (error) {
            throw new Error("No se pudieron leer los datos guardados de " + collection + ": " + error.message);
        }
    }

    function writeCollection(collection, records) {
        localStorage.setItem(keys[collection], JSON.stringify(records));
    }

    function createRepository(collection, seed, idField) {
        return {
            list: function () { return readCollection(collection, seed); },
            get: function (id) { return this.list().find(function (record) { return record[idField] === id; }) || null; },
            save: function (record) {
                const records = this.list();
                const index = records.findIndex(function (entry) { return entry[idField] === record[idField]; });
                if (index < 0) records.unshift(record);
                else records[index] = record;
                writeCollection(collection, records);
                return record;
            },
            remove: function (id) {
                writeCollection(collection, this.list().filter(function (record) { return record[idField] !== id; }));
            }
        };
    }

    const repositories = {
        clients: createRepository("clients", seedClients, "id"),
        items: createRepository("items", seedItems, "id"),
        sales: createRepository("sales", seedSales, "id")
    };

    function id(prefix) {
        return prefix + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    }

    function formatMoney(value) {
        return "$ " + Math.round(Number(value) || 0).toLocaleString("es-CO");
    }

    function escapeHTML(value) {
        return String(value == null ? "" : value).replace(/[&<>"']/g, function (character) {
            return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character];
        });
    }

    function rightArrowSvg() {
        return '<svg class="icono-flecha" width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M9.62012 18.25L15.8701 12L9.62012 5.75" stroke="#323544" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    }

    function trashSvg() {
        return '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M14.7223 12.7585C14.7426 12.3448 14.4237 11.9929 14.01 11.9726C13.5963 11.9522 13.2444 12.2711 13.2241 12.6848L12.9999 17.2415C12.9796 17.6552 13.2985 18.0071 13.7122 18.0274C14.1259 18.0478 14.4778 17.7289 14.4981 17.3152L14.7223 12.7585Z" fill="#323544"/><path d="M9.98802 11.9726C9.5743 11.9929 9.25542 12.3448 9.27577 12.7585L9.49993 17.3152C9.52028 17.7289 9.87216 18.0478 10.2859 18.0274C10.6996 18.0071 11.0185 17.6552 10.9981 17.2415L10.774 12.6848C10.7536 12.2711 10.4017 11.9522 9.98802 11.9726Z" fill="#323544"/><path fill-rule="evenodd" clip-rule="evenodd" d="M10.249 2C9.00638 2 7.99902 3.00736 7.99902 4.25V5H5.5C4.25736 5 3.25 6.00736 3.25 7.25C3.25 8.28958 3.95503 9.16449 4.91303 9.42267L5.54076 19.8848C5.61205 21.0729 6.59642 22 7.78672 22H16.2113C17.4016 22 18.386 21.0729 18.4573 19.8848L19.085 9.42267C20.043 9.16449 20.748 8.28958 20.748 7.25C20.748 6.00736 19.7407 5 18.498 5H15.999V4.25C15.999 3.00736 14.9917 2 13.749 2H10.249ZM14.499 5V4.25C14.499 3.83579 14.1632 3.5 13.749 3.5H10.249C9.83481 3.5 9.49902 3.83579 9.49902 4.25V5H14.499ZM5.5 6.5C5.08579 6.5 4.75 6.83579 4.75 7.25C4.75 7.66421 5.08579 8 5.5 8H18.498C18.9123 8 19.248 7.66421 19.248 7.25C19.248 6.83579 18.9123 6.5 18.498 6.5H5.5ZM6.42037 9.5H17.5777L16.96 19.7949C16.9362 20.191 16.6081 20.5 16.2113 20.5H7.78672C7.38995 20.5 7.06183 20.191 7.03807 19.7949L6.42037 9.5Z" fill="#323544"/></svg>';
    }

    function dateLabel(value) {
        return new Date(value + "T12:00:00").toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" });
    }

    function totals(sale) {
        const subtotal = sale.lines.reduce(function (sum, line) { return sum + line.quantity * line.unitPrice * 1.19; }, 0);
        const tax = subtotal * 19 / 119;
        return { subtotal: subtotal, tax: tax, total: subtotal };
    }

    function showError(error) {
        console.error(error);
        window.alert(error.message || "Ocurrió un error al guardar o cargar la información.");
    }

    async function persistThroughMicroservice(resource, payload, method, id) {
        const config = window.ScreenVentasConfig || {};
        if (!config.apiBaseUrl) return null;
        const baseUrl = String(config.apiBaseUrl).replace(/\/$/, "");
        const path = config.endpoints && config.endpoints[resource];
        if (!path) throw new Error("No hay configurado un endpoint para " + resource + ".");
        const url = baseUrl + path + (id ? "/" + encodeURIComponent(id) : "");
        const response = await fetch(url, {
            method: method || "POST",
            headers: Object.assign({ "Content-Type": "application/json" }, config.headers || {}),
            body: payload == null ? undefined : JSON.stringify(payload)
        });
        if (!response.ok) throw new Error("El microservicio respondió con el estado " + response.status + ".");
        const text = await response.text();
        return text ? JSON.parse(text) : null;
    }

    function setText(element, value) {
        if (element) element.textContent = value == null || value === "" ? "—" : value;
    }

    function normalizePhone(value) {
        const digits = String(value || "").replace(/\D/g, "");
        return digits.length > 10 && digits.slice(0, 2) === "57" ? digits.slice(2) : digits;
    }

    function validatePhoneInput(input, required) {
        input.required = required;
        input.inputMode = "numeric";
        input.removeAttribute("maxlength");
        input.minLength = 10;
        input.pattern = "[0-9]{10}";
        input.title = "Ingresa exactamente 10 dígitos.";
        input.value = normalizePhone(input.value);

        function updateValidity() {
            input.setCustomValidity(input.value && !/^\d{10}$/.test(input.value)
                ? "Ingresa un número telefónico válido de 10 dígitos."
                : "");
        }

        input.addEventListener("input", function () {
            input.value = input.value.replace(/\D/g, "").slice(0, 10);
            updateValidity();
        });
        input.addEventListener("blur", updateValidity);
        updateValidity();
    }

    function validateEmailInput(input) {
        input.type = "email";
        input.required = true;
        input.minLength = 6;
        input.maxLength = 254;
        input.pattern = "[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}";
        input.title = "Ingresa un correo válido, por ejemplo nombre@dominio.com.";

        function updateValidity() {
            const email = input.value.trim();
            input.setCustomValidity(email && (email.length < 6 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))
                ? "Ingresa un correo válido con al menos 6 caracteres y un dominio."
                : "");
        }

        input.addEventListener("input", updateValidity);
        input.addEventListener("blur", function () {
            input.value = input.value.trim();
            updateValidity();
        });
        updateValidity();
    }

    function validateTextInput(input, options) {
        input.required = options.required;
        input.minLength = options.minLength;
        input.maxLength = options.maxLength;

        function updateValidity() {
            input.setCustomValidity(input.value && !input.value.trim()
                ? "Este campo no puede contener solo espacios."
                : "");
        }

        input.addEventListener("input", updateValidity);
        input.addEventListener("blur", function () {
            input.value = input.value.trim();
            updateValidity();
        });
        updateValidity();
    }

    function clientType(client) {
        return client.type === "NIT" ? "Empresa" : "Persona";
    }

    function clientStatus(client) {
        return client.status === "Inactivo" ? "Inactivo" : "Activo";
    }

    function renderClients() {
        const list = document.querySelector("#lista-clientes");
        if (!list) return;
        const search = document.querySelector("#busqueda-clientes input");
        const selectedType = document.querySelector('#filtro-clientes button[aria-pressed="true"]');
        const selectedStatus = document.querySelector('#filtro-estado-clientes button[aria-pressed="true"]');
        const query = search ? search.value.trim().toLocaleLowerCase() : "";
        const typeFilter = selectedType ? selectedType.textContent.trim() : "Todos";
        const statusFilter = selectedStatus ? selectedStatus.textContent.trim() : "Activos";
        const clients = repositories.clients.list().filter(function (client) {
            const matchesQuery = [client.name, client.identification, client.email, client.phone].join(" ").toLocaleLowerCase().includes(query);
            const matchesType = typeFilter === "Todos" || clientType(client) === typeFilter;
            const status = clientStatus(client);
            const matchesStatus = statusFilter === "Todos" ||
                (statusFilter === "Activos" && status === "Activo") ||
                (statusFilter === "Inactivos" && status === "Inactivo");
            return matchesQuery && matchesType && matchesStatus;
        });
        list.innerHTML = "";
        clients.forEach(function (client) {
            const card = document.createElement("article");
            card.dataset.clientId = client.id;
            card.tabIndex = 0;
            card.setAttribute("role", "link");
            const inactiveBadge = clientStatus(client) === "Inactivo" ? '<span data-client-status="inactivo">Inactivo</span>' : "";
            card.innerHTML = '<div class="contenedor"><div class="contenedor"><h4>' + escapeHTML(client.name) + '</h4><span>' + clientType(client) + '</span>' + inactiveBadge + '</div>' +
                '<p>' + escapeHTML(client.type + " " + client.identification) + '</p><p>' + escapeHTML([client.city, client.department].filter(Boolean).join(", ")) + '</p></div>' +
                '<div class="contenedor"><span>' + escapeHTML(client.phone || "Sin teléfono") + '</span>' + rightArrowSvg() + '</div>';
            list.appendChild(card);
        });
        if (!clients.length) {
            list.innerHTML = '<div class="estado-vacio contenedor" role="status"><strong>No hay clientes registrados</strong><p>No hay registros disponibles para mostrar.</p></div>';
        }
        const count = document.querySelector("#encabezado-lista > div:first-child span");
        setText(count, clients.length + (clients.length === 1 ? " registro" : " registros"));
    }

    function renderSales() {
        const list = document.querySelector("#lista-ventas");
        if (!list) return;
        const search = document.querySelector("#busqueda-venta input");
        const selectedPayment = document.querySelector('#filtro-pago button[aria-pressed="true"]');
        const payment = selectedPayment ? selectedPayment.textContent.trim() : "Todas";
        const startDate = document.querySelector("#fecha-desde");
        const endDate = document.querySelector("#fecha-hasta");
        const from = startDate ? startDate.value : "";
        const through = endDate ? endDate.value : "";
        const query = search ? search.value.trim().toLocaleLowerCase() : "";
        let sales = repositories.sales.list().map(function (sale) {
            sale.total = totals(sale).total;
            return sale;
        });
        sales = sales.filter(function (sale) {
            const client = repositories.clients.get(sale.customerId);
            const matchSearch = [sale.id, client ? client.name : "", client ? client.identification : ""].join(" ").toLocaleLowerCase().includes(query);
            const matchPayment = payment === "Todas" || sale.payment === payment;
            const matchDate = (!from || sale.date >= from) && (!through || sale.date <= through);
            return matchSearch && matchPayment && matchDate;
        });
        list.innerHTML = "";
        sales.forEach(function (sale) {
            const client = repositories.clients.get(sale.customerId) || { name: "Cliente no encontrado", type: "", identification: "" };
            const card = document.createElement("a");
            card.href = "facturas.html?factura=" + encodeURIComponent(sale.id);
            card.setAttribute("aria-label", "Ver factura " + sale.id);
            card.innerHTML = '<div class="contenedor">' + escapeHTML(sale.id) + '</div><div class="contenedor"><h3>' + escapeHTML(client.name) +
                '</h3><p>' + escapeHTML(client.type + " " + client.identification) + '</p></div><div class="contenedor"><span>FECHA</span><strong>' +
                escapeHTML(dateLabel(sale.date)) + '</strong></div><div class="contenedor"><span>' + escapeHTML(sale.payment) +
                '</span><strong>' + formatMoney(totals(sale).total) + '</strong></div><div class="contenedor">' + rightArrowSvg() + '</div>';
            const paymentBadge = card.children[3].querySelector("span");
            if (paymentBadge) paymentBadge.dataset.payment = sale.payment === "Crédito" ? "credito" : sale.payment === "Contado" ? "contado" : "";
            list.appendChild(card);
        });
        if (!sales.length) {
            list.innerHTML = '<div class="estado-vacio contenedor" role="status"><strong>No hay ventas registradas</strong><p>No hay registros disponibles para mostrar.</p></div>';
        }
        setText(document.querySelector("#encabezado-listado > div:first-child p"), sales.length + " documentos encontrados");
        setText(document.querySelector("#encabezado-listado > div:last-child strong"), formatMoney(sales.reduce(function (sum, sale) { return sum + totals(sale).total; }, 0)));
    }

    function labeledValues(container) {
        const values = {};
        if (!container) return values;
        container.querySelectorAll("#contenedor-principal section > dl > div").forEach(function (block) {
            const label = block.querySelector("dt");
            const value = block.querySelector("dd");
            if (label && value) values[label.textContent.trim().toLocaleUpperCase()] = value;
        });
        return values;
    }

    function renderClientDetail() {
        if (!/detalle_cliente\.html/i.test(location.pathname)) return;
        const clientId = new URLSearchParams(location.search).get("cliente");
        if (!clientId) {
            setText(document.querySelector("#encabezado-pagina h2"), "No hay cliente seleccionado");
            setText(document.querySelector("#encabezado-pagina p"), "No hay registros disponibles para mostrar.");
            const actions = document.querySelector("#acciones-detalle-cliente");
            if (actions) actions.hidden = true;
            return;
        }
        const client = repositories.clients.get(clientId);
        if (!client) {
            setText(document.querySelector("#encabezado-pagina h2"), "No hay cliente registrado");
            setText(document.querySelector("#encabezado-pagina p"), "No hay registros disponibles para mostrar.");
            document.querySelectorAll("#identificacion dd, #ubicacion dd, #contacto dd").forEach(function (value) {
                setText(value, "");
            });
            return;
        }
        setText(document.querySelector("#encabezado-pagina h2"), client.name);
        setText(document.querySelector("#encabezado-pagina p"), clientType(client) + " · " + client.type + " " + client.identification);
        const values = labeledValues(document);
        const replacements = {
            "TIPO DE IDENTIFICACIÓN": client.type,
            "NÚMERO DE IDENTIFICACIÓN": client.identification,
            "NOMBRE DEL CLIENTE": client.name,
            "RAZÓN SOCIAL (SOCIEDADES)": client.legalName,
            "RÉGIMEN FISCAL O TRIBUTARIO": client.taxRegime,
            "PAÍS": client.country,
            "DEPARTAMENTO": client.department,
            "CIUDAD": client.city,
            "DIRECCIÓN": client.address,
            "TELÉFONO DEL CLIENTE": client.phone,
            "EMAIL": client.email,
            "REPRESENTANTE LEGAL": client.legalRepresentative,
            "TELÉFONO DEL REPRESENTANTE LEGAL": client.representativePhone
        };
        Object.keys(replacements).forEach(function (label) { setText(values[label], replacements[label]); });
        const statusButton = document.querySelector("#cambiar-estado-cliente");
        const statusLabel = document.querySelector("#estado-cliente-detalle");
        function updateStatusControls() {
            const status = clientStatus(client);
            setText(statusLabel, status);
            if (statusLabel) statusLabel.dataset.status = status === "Inactivo" ? "inactivo" : "activo";
            setText(statusButton, status === "Activo" ? "Inhabilitar" : "Activar");
        }
        updateStatusControls();
        if (statusButton) statusButton.addEventListener("click", function () {
            const currentStatus = clientStatus(client);
            const updatedStatus = currentStatus === "Activo" ? "Inactivo" : "Activo";
            const confirmed = window.confirm(currentStatus === "Activo"
                ? "¿Confirmas que deseas inhabilitar este cliente?"
                : "¿Confirmas que deseas activar este cliente?");
            if (!confirmed) return;
            try {
                const saved = persistThroughMicroservice("clients", { status: updatedStatus }, "PATCH", client.id);
                Promise.resolve(saved).then(function () {
                    repositories.clients.save(Object.assign({}, client, { status: updatedStatus }));
                    client.status = updatedStatus;
                    updateStatusControls();
                }).catch(showError);
            } catch (error) { showError(error); }
        });
        const editButton = document.querySelector("#editar-cliente");
        if (editButton) editButton.addEventListener("click", function () {
            const dialog = createDialog("Editar datos de contacto",
                '<div id="campos-edicion" class="campos-edicion contenedor">' +
                    editInput("Correo electrónico", "email", client.email, "email") +
                    editInput("Teléfono del cliente", "phone", normalizePhone(client.phone), "tel") +
                    editTextarea("Dirección", "address", client.address) +
                    editInput("Representante legal", "legalRepresentative", client.legalRepresentative, "text") +
                    editInput("Teléfono del representante", "representativePhone", normalizePhone(client.representativePhone), "tel") +
                '</div>', "Guardar cambios", function (dialog) {
                    const form = dialog.querySelector("form");
                    if (!form.reportValidity()) return false;
                    const updatedClient = Object.assign({}, client, {
                        email: form.elements.email.value.trim(),
                        phone: form.elements.phone.value.trim(),
                        address: form.elements.address.value.trim(),
                        legalRepresentative: form.elements.legalRepresentative.value.trim(),
                        representativePhone: form.elements.representativePhone.value.trim()
                    });
                    try {
                        repositories.clients.save(updatedClient);
                        Object.assign(client, updatedClient);
                        setText(values["DIRECCIÓN"], client.address);
                        setText(values["TELÉFONO DEL CLIENTE"], client.phone);
                        setText(values.EMAIL, client.email);
                        setText(values["REPRESENTANTE LEGAL"], client.legalRepresentative);
                        setText(values["TELÉFONO DEL REPRESENTANTE LEGAL"], client.representativePhone);
                    } catch (error) {
                        showError(error);
                        return false;
                    }
                });
            const form = dialog.querySelector("form");
            validateEmailInput(form.elements.email);
            validatePhoneInput(form.elements.phone, true);
            validateTextInput(form.elements.address, { required: false, minLength: 5, maxLength: 160 });
            validateTextInput(form.elements.legalRepresentative, { required: false, minLength: 2, maxLength: 100 });
            validatePhoneInput(form.elements.representativePhone, false);
        });
    }

    function renderInvoice() {
        const invoiceId = new URLSearchParams(location.search).get("factura");
        if (!invoiceId) {
            setText(document.querySelector("#titulo-factura"), "Factura sin seleccionar");
            setText(document.querySelector("#subtitulo-factura"), "No hay registros disponibles para mostrar.");
            const tbody = document.querySelector("#tarjeta-productos tbody");
            if (tbody) tbody.innerHTML = '<tr><td colspan="6">No hay productos registrados.</td></tr>';
            return;
        }
        const sale = repositories.sales.get(invoiceId);
        if (!sale) {
            setText(document.querySelector("#titulo-factura"), "Factura no encontrada");
            setText(document.querySelector("#subtitulo-factura"), "No hay registros disponibles para mostrar.");
            const tbody = document.querySelector("#tarjeta-productos tbody");
            if (tbody) tbody.innerHTML = '<tr><td colspan="6">No hay productos registrados.</td></tr>';
            return;
        }
        const client = repositories.clients.get(sale.customerId);
        if (!client) return showError(new Error("No se encontró el cliente asociado a la factura."));
        const sums = totals(sale);
        document.title = "Factura " + sale.id + " - Mi Caja PLUS";
        setText(document.querySelector("#titulo-factura"), "Factura " + sale.id);
        setText(document.querySelector("#subtitulo-factura"), "Venta realizada / Factura " + sale.id);
        setText(document.querySelector("#identificacion-cliente"), client.type + " " + client.identification);
        setText(document.querySelector("#nombre-cliente"), client.name);
        const contact = document.querySelector("#datos-contacto-cliente p");
        const address = document.querySelector("#direccion-cliente p");
        setText(contact, client.email);
        setText(address, client.address);
        setText(document.querySelector("#fecha-factura"), dateLabel(sale.date));
        setText(document.querySelector("#forma-pago"), sale.payment);
        setText(document.querySelector("#estado-pago"), sale.payment);
        const dueDateBlock = document.querySelector("#fecha-limite-factura");
        dueDateBlock.hidden = sale.payment !== "Crédito" || !sale.dueDate;
        if (sale.dueDate) setText(document.querySelector("#valor-fecha-limite"), dateLabel(sale.dueDate));
        const tbody = document.querySelector("#tarjeta-productos tbody");
        tbody.innerHTML = "";
        sale.lines.forEach(function (line) {
            const row = document.createElement("tr");
            row.innerHTML = '<td data-label="Código">' + escapeHTML(line.code) +
                '</td><td data-label="Artículo">' + escapeHTML(line.name) +
                '</td><td data-label="Cantidad">' + line.quantity +
                '</td><td data-label="Precio sin IVA">' + formatMoney(line.unitPrice) +
                '</td><td data-label="Precio con IVA">' + formatMoney(line.unitPrice * 1.19) +
                '</td><td data-label="Subtotal">' + formatMoney(line.unitPrice * line.quantity * 1.19) + '</td>';
            tbody.appendChild(row);
        });
        const rows = document.querySelectorAll("#tarjeta-resumen > div:nth-child(2) > div:last-child > div > span:last-child");
        setText(rows[0], formatMoney(sums.subtotal));
        setText(rows[1], formatMoney(sums.tax));
        setText(document.querySelector("#total-factura"), formatMoney(sums.total));
    }

    function setUpClientForm() {
        const form = document.querySelector("#formulario-cliente");
        if (!form) return;
        validateTextInput(form.elements["numero-identificacion"], { required: true, minLength: 5, maxLength: 20 });
        form.elements["numero-identificacion"].pattern = "[A-Za-z0-9.\\-]{5,20}";
        validateTextInput(form.elements["nombre-cliente"], { required: true, minLength: 2, maxLength: 100 });
        validateTextInput(form.elements["razon-social"], { required: false, minLength: 2, maxLength: 100 });
        validateTextInput(form.elements["regimen-tributario"], { required: true, minLength: 2, maxLength: 100 });
        validateTextInput(form.elements["pais-cliente"], { required: true, minLength: 2, maxLength: 60 });
        validateTextInput(form.elements["departamento-cliente"], { required: true, minLength: 2, maxLength: 80 });
        validateTextInput(form.elements["ciudad-cliente"], { required: true, minLength: 2, maxLength: 80 });
        validateTextInput(form.elements["direccion-cliente"], { required: true, minLength: 5, maxLength: 160 });
        validatePhoneInput(form.elements["telefono-cliente"], true);
        validateEmailInput(form.elements["email-cliente"]);
        validateTextInput(form.elements["representante-legal"], { required: false, minLength: 2, maxLength: 100 });
        validatePhoneInput(form.elements["telefono-representante"], false);
        form.querySelectorAll("section:first-child > div:last-child > div:first-child button").forEach(function (button) {
            button.addEventListener("click", function () {
                form.querySelectorAll("section:first-child > div:last-child > div:first-child button").forEach(function (option) {
                    option.setAttribute("aria-pressed", String(option === button));
                });
            });
        });
        form.addEventListener("submit", function (event) {
            event.preventDefault();
            if (!form.reportValidity()) return;
            const fields = form.querySelectorAll("input");
            const type = form.querySelector('section:first-child > div:last-child > div:first-child button[aria-pressed="true"]');
            const client = {
                id: id("cli"), type: type ? type.textContent.trim() : "NIT",
                identification: fields[0].value.trim(), name: fields[1].value.trim(), legalName: fields[2].value.trim(),
                taxRegime: fields[3].value.trim(), country: fields[4].value.trim(), department: fields[5].value.trim(),
                city: fields[6].value.trim(), address: fields[7].value.trim(), phone: fields[8].value.trim(),
                status: "Activo",
                email: fields[9].value.trim(), legalRepresentative: fields[10].value.trim(), representativePhone: fields[11].value.trim()
            };
            if (repositories.clients.list().some(function (entry) { return entry.identification === client.identification; })) {
                fields[0].setCustomValidity("Ya existe un cliente con este número de identificación.");
                fields[0].reportValidity();
                fields[0].setCustomValidity("");
                return;
            }
            Promise.resolve(persistThroughMicroservice("clients", client, "POST"))
                .then(function (result) {
                    if (result && result.id) client.id = result.id;
                    repositories.clients.save(client);
                    window.alert("Cliente guardado correctamente.");
                    location.href = "clientes.html";
                })
                .catch(showError);
        });
    }

    function createDialog(title, bodyContent, submitLabel, onSubmit) {
        const dialog = document.createElement("dialog");
        dialog.id = "dialogo-edicion";
        dialog.innerHTML = '<form method="dialog"><h2>' + escapeHTML(title) + '</h2>' + bodyContent +
            '<div id="acciones-dialogo" class="acciones-dialogo contenedor"><button id="cancelar-dialogo" class="boton-cancelar-dialogo" value="cancel">Cancelar</button><button id="guardar-dialogo" type="button" class="boton-guardar-dialogo" data-confirm>' +
            escapeHTML(submitLabel) + '</button></div></form>';
        document.body.appendChild(dialog);
        dialog.querySelector("[data-confirm]").addEventListener("click", function () {
            if (onSubmit(dialog) !== false) dialog.close();
        });
        dialog.addEventListener("close", function () { dialog.remove(); });
        dialog.showModal();
        return dialog;
    }

    function editInput(label, name, value, type, attributes) {
        return '<label class="campo-edicion">' + escapeHTML(label) + '<input type="' + escapeHTML(type || "text") +
            '" name="' + escapeHTML(name) + '" value="' + escapeHTML(value) + '"' + (attributes || "") + '></label>';
    }

    function editTextarea(label, name, value) {
        return '<label class="campo-edicion">' + escapeHTML(label) + '<textarea name="' + escapeHTML(name) + '">' +
            escapeHTML(value) + '</textarea></label>';
    }

    function createSearchDialog(options) {
        const dialog = document.createElement("dialog");
        dialog.id = "dialogo-buscador";
        dialog.innerHTML =
            '<form method="dialog">' +
                '<div class="contenedor" id="cabecera-buscador">' +
                    '<div class="contenedor"><h2>' + escapeHTML(options.title) + '</h2><p>' + escapeHTML(options.description) + '</p></div>' +
                    '<button id="cerrar-buscador" type="submit" value="cancel" aria-label="Cerrar">&times;</button>' +
                '</div>' +
                '<div class="contenedor" id="campo-busqueda-buscador">' +
                    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M17.2587 17.2593L21.2488 21.2494M19.75 11.2486C19.75 15.9419 15.9444 19.7465 11.25 19.7465C6.55558 19.7465 2.75 15.9419 2.75 11.2486C2.75 6.55528 6.55558 2.75061 11.25 2.75061C15.9444 2.75061 19.75 6.55528 19.75 11.2486Z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>' +
                    '<input type="search" autocomplete="off" placeholder="' + escapeHTML(options.placeholder) + '" aria-label="' + escapeHTML(options.placeholder) + '">' +
                '</div>' +
                '<div class="contenedor" id="estado-buscador" role="status">Cargando...</div>' +
                '<div class="contenedor" id="lista-buscador" role="list"></div>' +
                (options.quantity ? '<div class="contenedor" id="cantidad-buscador-contenedor"><label for="cantidad-buscador">Cantidad</label><input id="cantidad-buscador" type="number" min="1" value="1"></div>' : '') +
                '<div class="contenedor" id="acciones-buscador"><button id="cancelar-buscador" type="submit" value="cancel">Cancelar</button><button id="confirmar-buscador" type="button" disabled>' + escapeHTML(options.confirmLabel) + '</button></div>' +
            '</form>';
        document.body.appendChild(dialog);

        const searchInput = dialog.querySelector("#campo-busqueda-buscador input");
        const list = dialog.querySelector("#lista-buscador");
        const status = dialog.querySelector("#estado-buscador");
        const confirmButton = dialog.querySelector("#confirmar-buscador");
        let selected = null;
        let requestVersion = 0;

        async function load() {
            const version = ++requestVersion;
            status.textContent = "Buscando...";
            status.hidden = false;
            list.innerHTML = "";
            try {
                const results = await options.search(searchInput.value.trim());
                if (version !== requestVersion) return;
                if (!results.length) {
                    status.textContent = "No se encontraron resultados.";
                    status.hidden = false;
                    selected = null;
                    confirmButton.disabled = true;
                    return;
                }
                status.hidden = true;
                list.innerHTML = results.map(function (record, index) {
                    const card = options.renderCard(record);
                    return '<button type="button" class="resultado-buscador" aria-pressed="false" role="listitem" data-index="' + index + '">' + card + '</button>';
                }).join("");
                list.querySelectorAll(".resultado-buscador").forEach(function (card, index) {
                    card.addEventListener("click", function () {
                        list.querySelectorAll(".resultado-buscador").forEach(function (entry) { entry.classList.remove("seleccionado"); });
                        card.classList.add("seleccionado");
                        list.querySelectorAll(".resultado-buscador").forEach(function (entry) {
                            entry.setAttribute("aria-pressed", String(entry === card));
                        });
                        selected = results[index];
                        confirmButton.disabled = false;
                    });
                });
            } catch (error) {
                if (version !== requestVersion) return;
                status.textContent = "No fue posible realizar la búsqueda.";
                status.hidden = false;
                selected = null;
                confirmButton.disabled = true;
                showError(error);
            }
        }

        let timer = null;
        searchInput.addEventListener("input", function () {
            window.clearTimeout(timer);
            timer = window.setTimeout(load, 180);
        });
        confirmButton.addEventListener("click", function () {
            if (!selected) return;
            if (options.onConfirm(selected, dialog) !== false) dialog.close();
        });
        dialog.addEventListener("close", function () {
            window.clearTimeout(timer);
            dialog.remove();
        });
        dialog.showModal();
        searchInput.focus();
        load();
    }

    function setUpSaleForm() {
        const addButton = document.querySelector("#agregar-articulo");
        const confirmButton = document.querySelector("#generar-venta");
        if (!addButton || !confirmButton) return;
        const customerIdInput = document.querySelector("#seccion-cliente > div:nth-child(2) > div:first-child input");
        const customerNameInput = document.querySelector("#seccion-cliente > div:nth-child(2) > div:nth-child(2) input");
        customerIdInput.readOnly = true;
        customerNameInput.readOnly = true;
        const initialClient = repositories.clients.list().find(function (client) {
            return client.identification === customerIdInput.value.trim() && clientStatus(client) === "Activo";
        });
        let selectedClient = initialClient || null;
        if (selectedClient) customerIdInput.dataset.clientId = selectedClient.id;
        else if (customerIdInput.value.trim()) {
            customerIdInput.value = "";
            customerNameInput.value = "";
        }
        const paymentOptions = document.querySelectorAll('input[name="forma-pago"]');
        const creditDateField = document.querySelector("#campo-fecha-limite");
        const creditDateInput = document.querySelector("#fecha-limite-credito");
        const emissionDate = document.querySelector("#fecha-emision");
        if (emissionDate) emissionDate.textContent = new Date().toLocaleDateString("es-CO");
        const now = new Date();
        const today = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" +
            String(now.getDate()).padStart(2, "0");
        creditDateInput.min = today;
        function updateCreditDateAvailability() {
            const isCredit = document.querySelector('input[name="forma-pago"]:checked').value === "Crédito";
            creditDateField.hidden = !isCredit;
            creditDateInput.disabled = !isCredit;
            creditDateInput.required = isCredit;
            if (!isCredit) creditDateInput.value = "";
        }
        paymentOptions.forEach(function (option) {
            option.addEventListener("change", updateCreditDateAvailability);
        });
        updateCreditDateAvailability();
        let lines = Array.from(document.querySelectorAll("#seccion-productos tbody tr")).map(function (row) {
            const cells = row.querySelectorAll("td");
            const quantity = Number(cells[2].textContent) || 1;
            const unitPrice = Number(cells[3].textContent.replace(/[^\d]/g, "")) || 0;
            return { code: cells[0].textContent.trim(), name: cells[1].textContent.trim(), quantity: quantity, unitPrice: unitPrice };
        });

        const customerButton = document.querySelector("#seccion-cliente > div:nth-child(2) > div:first-child button");
        if (customerButton) customerButton.addEventListener("click", function () {
            createSearchDialog({
                title: "Buscar cliente",
                description: "Busca por nombre, identificación o correo.",
                placeholder: "Nombre o número de identificación",
                confirmLabel: "Seleccionar",
                search: function (query) {
                    return window.ScreenVentasAPI.searchClients(query);
                },
                renderCard: function (client) {
                    return '<div class="resultado-datos contenedor"><strong>' + escapeHTML(client.name) + '</strong><span>' + escapeHTML(client.type + " " + client.identification) + '</span><small>' + escapeHTML([client.city, client.department].filter(Boolean).join(", ")) + '</small></div>';
                },
                onConfirm: function (client) {
                selectedClient = client;
                customerIdInput.value = selectedClient.identification;
                customerIdInput.dataset.clientId = selectedClient.id;
                customerNameInput.value = selectedClient.name;
                }
            });
        });
        addButton.addEventListener("click", function () {
            createSearchDialog({
                title: "Buscar producto o servicio",
                description: "Selecciona un artículo activo para agregarlo.",
                placeholder: "Código, nombre o tipo",
                confirmLabel: "Agregar",
                quantity: true,
                search: function (query) {
                    return window.ScreenVentasAPI.searchItems(query);
                },
                renderCard: function (item) {
                    const salePrice = item.price * (1 - item.discount / 100);
                    return '<div class="resultado-datos contenedor"><strong>' + escapeHTML(item.name) + '</strong><span>' + escapeHTML(item.code + " · " + item.type) + '</span></div><strong class="resultado-precio">' + escapeHTML(formatMoney(salePrice)) + '</strong>';
                },
                onConfirm: function (item, dialog) {
                const quantity = Number(dialog.querySelector("#cantidad-buscador").value);
                if (!item || quantity < 1) return false;
                lines.push({ code: item.code, name: item.name, quantity: quantity, unitPrice: item.price * (1 - item.discount / 100) });
                renderSaleLines();
                }
            });
        });

        function renderSaleLines() {
            const tbody = document.querySelector("#seccion-productos tbody");
            tbody.innerHTML = "";
            lines.forEach(function (line, index) {
                const row = document.createElement("tr");
                row.innerHTML = '<td data-label="Código">' + escapeHTML(line.code) +
                    '</td><td data-label="Artículo">' + escapeHTML(line.name) +
                    '</td><td data-label="Cantidad">' + line.quantity +
                    '</td><td data-label="Precio sin IVA">$ ' + Math.round(line.unitPrice) +
                    '</td><td data-label="Precio con IVA">' + formatMoney(line.unitPrice * 1.19) +
                    '</td><td data-label="Subtotal">' + formatMoney(line.unitPrice * line.quantity * 1.19) +
                    '</td><td data-label="Quitar"><button type="button" data-remove-line="' + index + '" aria-label="Quitar artículo">' + trashSvg() + '</button></td>';
                tbody.appendChild(row);
            });
            updateSaleTotals();
            const subtitle = document.querySelector("#seccion-productos > header:first-child p");
            setText(subtitle, lines.length + (lines.length === 1 ? " línea añadida al documento" : " líneas añadidas al documento"));
        }

        function updateSaleTotals() {
            const sum = totals({ lines: lines });
            const rows = document.querySelectorAll("#seccion-resumen > footer:last-child > div:first-child > div > span:last-child");
            setText(rows[0], formatMoney(sum.subtotal));
            setText(rows[1], formatMoney(sum.tax));
            setText(rows[2], formatMoney(sum.total));
        }

        document.querySelector("#seccion-productos tbody").addEventListener("click", function (event) {
            const remove = event.target.closest("[data-remove-line]");
            if (!remove) return;
            lines.splice(Number(remove.dataset.removeLine), 1);
            renderSaleLines();
        });
        confirmButton.addEventListener("click", function (event) {
            event.preventDefault();
            if (!selectedClient) {
                window.alert("Selecciona un cliente antes de generar la venta.");
                return;
            }
            if (!lines.length) {
                window.alert("Agrega al menos un producto o servicio.");
                return;
            }
            const paymentOption = document.querySelector('input[name="forma-pago"]:checked');
            if (paymentOption.value === "Crédito" && (!creditDateInput.value || creditDateInput.value < today)) {
                window.alert("Selecciona una fecha límite de crédito válida.");
                creditDateInput.focus();
                return;
            }
            try {
                const nextNumber = repositories.sales.list().reduce(function (maximum, sale) {
                    const number = Number(sale.id.replace(/\D/g, "")) || 0;
                    return Math.max(maximum, number);
                }, 1242) + 1;
                const sale = {
                    id: "FV-" + String(nextNumber).padStart(6, "0"),
                    customerId: selectedClient.id,
                    date: new Date().toISOString().slice(0, 10),
                    payment: paymentOption.value,
                    dueDate: paymentOption.value === "Crédito" ? creditDateInput.value : null,
                    lines: lines.map(function (line) { return Object.assign({}, line); })
                };
                Promise.resolve(persistThroughMicroservice("sales", sale, "POST"))
                    .then(function (result) {
                        if (result && result.id) sale.id = result.id;
                        repositories.sales.save(sale);
                        location.href = "facturas.html?factura=" + encodeURIComponent(sale.id);
                    })
                    .catch(showError);
            } catch (error) { showError(error); }
        });
        renderSaleLines();
    }

    function bindListControls() {
        const clientSearch = document.querySelector("#busqueda-clientes input");
        if (clientSearch) clientSearch.addEventListener("input", renderClients);
        document.querySelectorAll("#filtro-clientes, #filtro-estado-clientes").forEach(function (group) {
            const buttons = group.querySelectorAll(".btn-pestana");
            buttons.forEach(function (button) {
                button.addEventListener("click", function () {
                    buttons.forEach(function (entry) {
                        const active = entry === button;
                        entry.classList.toggle("activo", active);
                        entry.setAttribute("aria-pressed", String(active));
                    });
                    renderClients();
                });
            });
        });
        const saleSearch = document.querySelector("#busqueda-venta input");
        if (saleSearch) saleSearch.addEventListener("input", renderSales);
        const paymentButtons = document.querySelectorAll("#filtro-pago button");
        paymentButtons.forEach(function (button) {
            button.addEventListener("click", function () {
                paymentButtons.forEach(function (entry) {
                    const active = entry === button;
                    entry.classList.toggle("activo", active);
                    entry.setAttribute("aria-pressed", String(active));
                });
                renderSales();
            });
        });
        const startDate = document.querySelector("#fecha-desde");
        const endDate = document.querySelector("#fecha-hasta");
        const clearDatesButton = document.querySelector(".limpiar-fechas");
        if (startDate && endDate) {
            const now = new Date();
            const today = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" +
                String(now.getDate()).padStart(2, "0");
            function updateDateConstraints() {
                startDate.max = endDate.value || today;
                endDate.min = startDate.value;
                endDate.max = today;
            }
            function handleDateChange(changedInput) {
                if (changedInput.value > today) changedInput.value = today;
                if (startDate.value && endDate.value && startDate.value > endDate.value) {
                    if (changedInput === startDate) endDate.value = startDate.value;
                    else startDate.value = endDate.value;
                }
                updateDateConstraints();
                renderSales();
            }
            startDate.addEventListener("change", function () { handleDateChange(startDate); });
            endDate.addEventListener("change", function () { handleDateChange(endDate); });
            if (clearDatesButton) {
                clearDatesButton.addEventListener("click", function () {
                    startDate.value = "";
                    endDate.value = "";
                    updateDateConstraints();
                    renderSales();
                });
            }
            updateDateConstraints();
        }
        document.querySelectorAll("#boton-imprimir, #imprimir-factura").forEach(function (button) { button.addEventListener("click", function () { window.print(); }); });
    }

    function unwrapApiCollection(response) {
        if (Array.isArray(response)) return response;
        if (response && Array.isArray(response.data)) return response.data;
        if (response && Array.isArray(response.content)) return response.content;
        return [];
    }

    async function loadBackendCollections() {
        const config = window.ScreenVentasConfig || {};
        if (!config.apiBaseUrl) return;

        for (const resource of ["clients", "items", "sales"]) {
            try {
                const response = await persistThroughMicroservice(resource, null, "GET");
                if (response != null) writeCollection(resource, unwrapApiCollection(response));
            } catch (error) {
                console.warn("No se pudieron cargar " + resource + " desde el backend.", error);
            }
        }
    }

    async function initialize() {
        try {
            await loadBackendCollections();
            Object.keys(repositories).forEach(function (key) { repositories[key].list(); });
            renderClients();
            renderSales();
            renderClientDetail();
            renderInvoice();
            bindListControls();
            setUpClientForm();
            setUpSaleForm();
        } catch (error) {
            showError(error);
        }
    }

    window.AppData = {
        clients: repositories.clients,
        items: repositories.items,
        sales: repositories.sales,
        formatMoney: formatMoney
    };

    window.ScreenVentasConfig = Object.assign({
        apiBaseUrl: "",
        endpoints: {
            clients: "/api/clients",
            items: "/api/items",
            sales: "/api/sales"
        },
        headers: {}
    }, window.ScreenVentasConfig || {});

    window.MiCajaAPI = {
        setBaseUrl: function (baseUrl) { window.ScreenVentasConfig.apiBaseUrl = String(baseUrl || "").replace(/\/$/, ""); },
        setHeaders: function (headers) { window.ScreenVentasConfig.headers = headers || {}; },
        setEndpoints: function (endpoints) { window.ScreenVentasConfig.endpoints = Object.assign(window.ScreenVentasConfig.endpoints, endpoints || {}); },
        list: function (resource) {
            return persistThroughMicroservice(resource, null, "GET");
        },
        createClient: function (client) {
            return persistThroughMicroservice("clients", client, "POST");
        },
        updateClient: function (id, changes) {
            return persistThroughMicroservice("clients", changes, "PATCH", id);
        },
        createSale: function (sale) {
            return persistThroughMicroservice("sales", sale, "POST");
        }
    };

    // Punto de integración para reemplazar las búsquedas locales por endpoints del backend.
    window.ScreenVentasAPI = Object.assign({
        searchClients: function (query) {
            const normalized = String(query || "").trim().toLocaleLowerCase();
            return Promise.resolve(repositories.clients.list().filter(function (client) {
                return clientStatus(client) === "Activo" &&
                    [client.name, client.type, client.identification, client.email, client.city, client.department]
                    .filter(Boolean).join(" ").toLocaleLowerCase().includes(normalized);
            }));
        },
        searchItems: function (query) {
            const normalized = String(query || "").trim().toLocaleLowerCase();
            return Promise.resolve(repositories.items.list().filter(function (item) {
                return item.status === "Activo" && [item.code, item.name, item.type]
                    .filter(Boolean).join(" ").toLocaleLowerCase().includes(normalized);
            }));
        }
    }, window.ScreenVentasAPI || {});
    document.addEventListener("DOMContentLoaded", initialize);
}());
