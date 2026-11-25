import json
import urllib.request
import urllib.error
from functools import wraps
from flask import request, jsonify

URL_AGW_USUARIOS = "http://127.0.0.1:8000/agw/verificar-acceso"

def consultar_agw_usuarios(token: str, modulo: str, nit_empresa: str = "") -> dict:
    cuerpo = json.dumps({
        "modulo": modulo,
        "nit": nit_empresa,
        "token": token or ""
    }).encode("utf-8")

    peticion = urllib.request.Request(
        URL_AGW_USUARIOS,
        data=cuerpo,
        headers={
            "Content-Type": "application/json; charset=utf-8",
            "Authorization": f"Bearer {token or ''}"
        },
        method="POST"
    )
    try:
        with urllib.request.urlopen(peticion, timeout=5) as respuesta:
            return json.loads(respuesta.read().decode("utf-8"))
    except urllib.error.HTTPError as err:
        try:
            return json.loads(err.read().decode("utf-8"))
        except Exception:
            return {"ok": False, "codigo": err.code, "error": "Acceso denegado por el AGW."}
    except Exception:
        return {
            "ok": False,
            "codigo": 503,
            "error": "El AGW de Usuarios (puerto 8000) no responde.",
            "redirigir_a": "/index.html"
        }

def exigir_sesion_agw(nombre_modulo: str, requerir_nit: bool = True):
    """
    Valida el token contra el nuevo servidor_agw.py.
    Extrae el NIT de la empresa desde el JSON body, query params (?nit=...) o header X-Nit-Empresa.
    """
    def decorador(funcion_del_modulo):
        @wraps(funcion_del_modulo)
        def envoltura(*args, **kwargs):
            # 1. Extraer Token Bearer
            auth_header = request.headers.get("Authorization", "")
            token = auth_header.removeprefix("Bearer ").strip() if auth_header.startswith("Bearer ") else ""

            # 2. Extraer el NIT de la empresa desde la petición entrante
            data_json = request.get_json(silent=True) or {}
            nit = (
                kwargs.get("nit")
                or data_json.get("nit_empresa")
                or data_json.get("nit")
                or request.args.get("nit_empresa")
                or request.args.get("nit")
                or request.headers.get("X-Nit-Empresa", "")
            )
            nit = str(nit).strip()

            if requerir_nit and not nit:
                return jsonify({
                    "ok": False,
                    "error": "Debe especificar el 'nit_empresa' (en el JSON, URL o header X-Nit-Empresa) para validar el vínculo."
                }), 400

            # 3. Consultar al AGW de Usuarios
            autorizacion = consultar_agw_usuarios(token, nombre_modulo, nit)
            if not autorizacion.get("ok"):
                return jsonify(autorizacion), int(autorizacion.get("codigo", 401))

            # 4. Estandarizar llaves para los microservicios de Ventas, Catálogo y Reportes
            autorizacion["nit_empresa"] = autorizacion.get("nit_autorizado", nit)
            autorizacion["autorizado_por"] = autorizacion.get("nombre", autorizacion.get("id_usuario", "sistema"))

            return funcion_del_modulo(sesion_agw=autorizacion, *args, **kwargs)
        return envoltura
    return decorador