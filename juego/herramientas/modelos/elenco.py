"""
EL ELENCO: enemigos GENERIK, jefes y objetos de nivel.
Genera recursos/modelos/elenco.{json,bin}.
Correr:  /opt/bl/venv/bin/python elenco.py [ids…]     (sin ids vuelve a esculpir todo)
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from elenco_base import corre
import elenco_enemigos                                                              # noqa: F401
for m in ('elenco_jefes', 'elenco_objetos'):
    if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), m + '.py')): __import__(m)

if __name__ == '__main__':
    corre(sys.argv[1:], os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'recursos', 'modelos', 'elenco'))
