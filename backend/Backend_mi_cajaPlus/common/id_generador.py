def generar_consecutivo_9_cahrs(cursor, tabla:str, columna_pk:str, prefijo:str)->str:
    patron = f"{prefijo}-%"
    consulta = f"SELECT{columna_pk} FROM {tabla} WHERE {columna_pk} LIKE %s ORDER BY {columna_pk} DESC LIMIT 1"
    cursor.execute(consulta, (patron,))
    fila = cursor.fetchone()
    
    if not fila:
        return f"{prefijo}-00001" if len(prefijo)== 3 else f"{prefijo}-00001"
    
    ultimo_id= fila[columna_pk] if isinstance(fila,dict) else fila[0]
    partes= ultimo_id.split("-")
    numero= int(partes[1])+1
    digitos_disponibles =9 - len(prefijo)-1
    return f"{prefijo}-{numero:0{digitos_disponibles}d}"