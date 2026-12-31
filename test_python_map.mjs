// Architecture Map legge Python: file, classi, funzioni, import e chiamate.
import assert from 'node:assert/strict';
import {analyze} from './src/architecture/analyzer.js';
import {buildGraph} from './src/architecture/graph.js';
import {refs} from './src/ai/context.js';
const files={'main.py':`import os, util.calc
from pkg import saluti
from pkg.base import Animale as A  # commento con def finta():
import requests

TESTO = """
def non_esiste():
    pass
"""

class Cane(A):
    def verso(self,
              forte=False):
        if forte and self:
            return self.abbaia()
        return 'bau'
    def abbaia(self):
        return util.calc.doppio(2)

def main():
    saluti.ciao()
    Cane().verso()

if __name__ == '__main__':
    main()
`,'util/__init__.py':'','util/calc.py':'def doppio(x):\n    return x * 2\n','pkg/__init__.py':'','pkg/saluti.py':'def ciao():\n    print("ciao")\n','pkg/base.py':'class Animale:\n    pass\n','vecchio.py':'x = 1\n'};
const r=await analyze(files),g=buildGraph(r.analyses,{excluded:r.excluded}),ids=new Set(g.nodes.map(n=>n.id));
const ok=(n,v)=>{console.log(n,!!v);assert.ok(v,n)},has=(a,b,t)=>g.edges.some(e=>e.from===a&&e.to===b&&e.type===t);
ok('classi, metodi e funzioni',['sym:main.py#Cane','sym:main.py#Cane.verso','sym:main.py#Cane.abbaia','sym:main.py#main','sym:util/calc.py#doppio'].every(x=>ids.has(x)));
ok('testo dentro stringhe e commenti non conta',!ids.has('sym:main.py#non_esiste')&&!ids.has('sym:main.py#finta'));
ok('import tra file',['file:util/calc.py','file:pkg/saluti.py','file:pkg/base.py'].every(t=>has('file:main.py',t,'import')));
ok('librerie esterne e di Python distinte',g.nodes.find(n=>n.id==='ext:requests').kind==='pacchetto Python'&&g.nodes.find(n=>n.id==='ext:os').kind==='modulo di Python');
ok('chiamate',has('sym:main.py#main','sym:pkg/saluti.py#ciao','call')&&has('sym:main.py#Cane.abbaia','sym:util/calc.py#doppio','call')&&has('sym:main.py#Cane.verso','sym:main.py#Cane.abbaia','call')&&has('file:main.py','sym:main.py#main','call'));
ok('ereditarietà',has('sym:main.py#Cane','sym:pkg/base.py#Animale','extends'));
ok('punto di ingresso e file non usato',g.nodes.find(n=>n.id==='file:main.py').entry==='verified'&&g.unused.includes('file:vecchio.py')&&!g.unused.includes('file:pkg/saluti.py'));
ok('parametri e complessità',g.nodes.find(n=>n.id==='sym:main.py#Cane.verso').params.join()==='forte=False'&&g.nodes.find(n=>n.id==='sym:main.py#Cane.verso').cx===3);
const c=refs('app/x.py','from . import y\nfrom .z import f\nimport util.calc, pkg\n',{'app/y.py':'','app/z.py':'','util/calc.py':'','pkg/__init__.py':'','app/x.py':''});
ok('l’AI riceve i file importati',['app/y.py','app/z.py','util/calc.py','pkg/__init__.py'].every(n=>c.has(n)));
