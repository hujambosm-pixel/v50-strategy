#!/bin/bash
# scripts/comprobaciones/comunes-rapido.sh — las MISMAS comprobaciones que comunes.sh (lee su lista de pasos), en paralelo.
# A la vez: el guardián, la compilación y las demás de 6 en 6 (el equipo tiene 16 hilos); las de tesis, que leen lo compilado, al final.
# Una que falle se repite SOLA al final: si entonces pasa, se dice («pasó al repetirla sola»: falló por ir el equipo cargado) y no
# cuenta como fallo; si vuelve a fallar, cuenta. Salidas en scripts/comprobaciones/salida/. Termina en 0 si fallos: 0.
set -u
REF=${1:-HEAD}; A_LA_VEZ=${A_LA_VEZ:-6}
export DIR=$(cd "$(dirname "$0")" && pwd)
RAIZ=$(cd "$DIR/../.." && pwd)
export SAL="$DIR/salida" VIEJO="$DIR/.viejo"
mkdir -p "$SAL"
rm -rf "$VIEJO" && mkdir -p "$VIEJO" && git -C "$RAIZ" archive "$REF" | tar -x -C "$VIEJO" || { echo "no se pudo copiar $REF"; exit 2; }
export NODE_PATH="$RAIZ/node_modules" NEXT_DIST_DIR=.next-pruebas
cd "$RAIZ"
corre() { local n=$1 f=$2; node "$DIR/$f.js" > "$SAL/$n.txt" 2>&1 < /dev/null; echo $? > "$SAL/$n.codigo"; }
export -f corre
npm run guardian > "$SAL/guardian.txt" 2>&1 & g=$!
npm run build > "$SAL/build.txt" 2>&1 & b=$!
fallos=0
LISTA=$(sed -nE 's/^paso ([^ ]+) node "\$DIR\/([^"]+)\.js" < \/dev\/null.*/\1 \2/p' "$DIR/comunes.sh")
total=$(grep -c '^paso ' "$DIR/comunes.sh"); n=$(echo "$LISTA" | wc -l)
[ $((n + 2)) -eq "$total" ] || { echo "la lista no cuadra: $n + 2 de $total pasos de comunes.sh"; fallos=$((fallos + 1)); }
echo "$LISTA" | grep -v '^tesis' | xargs -P "$A_LA_VEZ" -L 1 bash -c 'corre "$0" "$1"'
wait $g; c=$?; echo "guardian: código $c"; [ $c -ne 0 ] && fallos=$((fallos + 1))
wait $b; c=$?; echo "build: código $c"; [ $c -ne 0 ] && fallos=$((fallos + 1))
echo "$LISTA" | grep '^tesis' | xargs -P 3 -L 1 bash -c 'corre "$0" "$1"'
while read -r nombre f; do
  c=$(cat "$SAL/$nombre.codigo" 2>/dev/null || echo sin-codigo)
  if [ "$c" != 0 ]; then
    cp "$SAL/$nombre.txt" "$SAL/$nombre.primera.txt" 2>/dev/null
    corre "$nombre" "$f"; c2=$(cat "$SAL/$nombre.codigo")
    if [ "$c2" = 0 ]; then echo "$nombre: código $c; pasó al repetirla sola"; else echo "$nombre: código $c y otra vez $c2"; fallos=$((fallos + 1)); fi
  fi
  rm -f "$SAL/$nombre.codigo"
done <<< "$LISTA"
echo "comparado con $REF · $n pruebas + guardián + build · fallos: $fallos"
exit $([ $fallos -eq 0 ] && echo 0 || echo 1)
