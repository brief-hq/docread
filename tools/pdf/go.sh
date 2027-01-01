# go.sh ENGINE OUTBASE [SHARDS] [LIST]
n=${3:-4}; for i in $(seq 0 $((n-1))); do node /work/ev/run.mjs $1 $2 ${4:-/work/ev/all.txt} $i $n & done; wait; cat $2.[0-9]* > $2.jsonl; rm $2.[0-9]*; wc -l $2.jsonl
