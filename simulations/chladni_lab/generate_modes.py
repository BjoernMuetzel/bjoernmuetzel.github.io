"""Generate the 10 lowest nonconstant modes for each rasterized domain.
Run with Python, NumPy and SciPy; not needed to use the web application.
"""
from pathlib import Path
import json
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import eigsh

N = 49
H = 2/N
SHAPES = ['circle','3','square','5','6','8','12','annulus','L']

def polygon(key):
    if key=='square': return [(-.9,-.9),(.9,-.9),(.9,.9),(-.9,.9)]
    if key=='L': return [(-.9,-.9),(0,-.9),(0,0),(.9,0),(.9,.9),(-.9,.9)]
    n=int(key)
    return [(.96*np.cos(-np.pi/2+2*np.pi*i/n),.96*np.sin(-np.pi/2+2*np.pi*i/n)) for i in range(n)]

def mask(key,x,y):
    if key in ('circle','annulus'):
        r=x*x+y*y
        return (r<=.94**2)&((r>=.36**2) if key=='annulus' else True)
    p=polygon(key); inside=np.zeros_like(x,dtype=bool)
    for a,b in zip(p,p[1:]+p[:1]):
        if a[1]!=b[1]:
            inside ^= ((a[1]>y)!=(b[1]>y)) & (x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])
    return inside

def generate():
    x,y=np.meshgrid(-1+(np.arange(N)+.5)*H,-1+(np.arange(N)+.5)*H)
    data={'grid':N,'shapes':{}}
    for key in SHAPES:
        active=mask(key,x,y); ids=np.full((N,N),-1); ids[active]=np.arange(active.sum())
        rows=[]; cols=[]; vals=[]
        for j,i in np.argwhere(active):
            a=ids[j,i]; degree=0
            for dj,di in [(0,1),(0,-1),(1,0),(-1,0)]:
                J,I=j+dj,i+di
                if 0<=J<N and 0<=I<N and active[J,I]:
                    rows.append(a); cols.append(ids[J,I]); vals.append(-1); degree+=1
            rows.append(a); cols.append(a); vals.append(degree)
        A=coo_matrix((np.array(vals,dtype=float),(rows,cols)),shape=(active.sum(),active.sum())).tocsr()/H**2
        lam,U=eigsh(A,k=17,sigma=-.01,which='LM',tol=1e-11,v0=np.random.default_rng(125).normal(size=active.sum()))
        order=np.argsort(lam); modes=[]
        for k in order:
            if lam[k]<1e-6: continue
            u=U[:,k]; residual=np.linalg.norm(A@u-lam[k]*u)
            assert residual<1e-6, residual
            u=u/np.max(np.abs(u))
            if u[np.argmax(np.abs(u))]<0:u=-u
            modes.append({'lambda':round(float(lam[k]),9),'u':np.round(u,7).tolist()})
            if len(modes)==10:break
        data['shapes'][key]={'ids':ids.ravel().tolist(),'modes':modes}
        print(key,active.sum(),len(modes),modes[0]['lambda'],modes[-1]['lambda'],flush=True)
    Path(__file__).with_name('modes.js').write_text('// Generated numerical eigenmodes. See generate_modes.py.\nwindow.CHladniModes = '+json.dumps(data,separators=(',',':'))+';\n')

if __name__=='__main__':generate()
