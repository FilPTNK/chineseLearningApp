"""This voice lets a first tone drift up, close to a second one. This holds it level."""
import numpy as np
R=24000

def path_at(x):
    """Pitch over time in Hz, and when it starts, in samples."""
    F=90*1.02**np.arange(98);N=720;best=[]
    lag=np.round(R/F).astype(int);y=np.r_[x,np.zeros(1300)];pk=abs(x).max()
    fr=[];ts=[]
    for c in range(0,len(x)-N,240):
        s=y[c:c+N]
        if np.sqrt((s**2).mean())<.05*pk:continue
        e=(s**2).sum();fr.append([(s@y[c+k:c+k+N])/np.sqrt(e*(y[c+k:c+k+N]**2).sum()+1e-12) for k in lag]);ts.append(c+N//2)
    fr=np.array(fr)+.0012*np.arange(98);D=.02*abs(np.arange(98)[:,None]-np.arange(98)[None]);D[D>.12]=1e9
    sc=fr[0].copy();bk=[]
    for r in fr[1:]:m=sc[:,None]-D;bk.append(m.argmax(0));sc=m.max(0)+r
    j=int(sc.argmax());p=[j]
    for b in reversed(bk):j=int(b[j]);p.append(j)
    p=np.array(p[::-1]);ok=fr[np.arange(len(p)),p]>.72;ts=np.array(ts)
    i=np.flatnonzero(ok);return F[p[i[0]:i[-1]+1]],ts[i[0]:i[-1]+1]
def flatten(x,keep=.25):
    """TD-PSOLA: brings the pitch to its own middle, keeping a quarter of its movement, and no lower than
    a high tone should be."""
    f,t=path_at(x);st=np.convolve(np.pad(12*np.log2(f),2,'edge'),np.ones(5)/5,'valid');mid=np.median(st);to=max(mid,12*np.log2(200)+5)
    old=lambda i:2**(np.interp(i,t,st)/12);new=lambda i:2**((to+(np.interp(i,t,st)-mid)*keep)/12)
    a,b=t[0],t[-1];marks=[];i=a+int(np.argmax(x[a:a+int(R/old(a))]))
    while i<b:
        marks.append(i);T=R/old(i);l,h=int(i+.8*T),int(i+1.2*T)
        if h>=len(x):break
        i=l+int(np.argmax(x[l:h]))
    marks=np.array(marks);y=np.zeros(len(x));w=np.zeros(len(x));s=float(marks[0])
    while s<=marks[-1]:
        k=marks[np.argmin(abs(marks-s))];T=int(R/old(k));lo,hi=max(k-T,0),min(k+T,len(x));g=.5-.5*np.cos(2*np.pi*(np.arange(lo,hi)-(k-T))/(2*T))
        o=int(round(s))-k;m=(np.arange(lo,hi)+o>=0)&(np.arange(lo,hi)+o<len(x));q=np.arange(lo,hi)[m]+o;y[q]+=x[lo:hi][m]*g[m];w[q]+=g[m];s+=R/new(s)
    y/=np.maximum(w,.35)
    # The consonant before and the fade after are left as they were.
    n=240;r=np.zeros(len(x));r[marks[0]:marks[-1]]=1;r=np.convolve(r,np.ones(n)/n,'same');return x*(1-r)+y*r
