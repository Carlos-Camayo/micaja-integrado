import os
from pathlib import Path
from dotenv import load_dotenv
import mysql.connector

# Carga variables si existe un .env en la raíz o en servicios-python
load_dotenv()

def obtener_conexion():
    return mysql.connector.connect(
        host=os.getenv("DB_HOST", "localhost"),
        user=os.getenv("DB_USER", "root"),
        password=os.getenv("DB_PASSWORD", ""),
        database=os.getenv("DB_NAME", "mi_caja_plus_adso09"),
        port=int(os.getenv("DB_PORT", 3306))
    )