# score.sh WASM: rerun every file and print the scores
cd /work; bash ev/go.sh /work/$1 cur/now 8 2>&1 | tail -3; bash ev/go.sh /work/$1 cur/now-gt 4 /work/ev/gt.txt 2>&1 | tail -1
node ev/judge.mjs now bad > cur/judge.txt 2>&1; head -${2:-60} cur/judge.txt | cut -c1-200
