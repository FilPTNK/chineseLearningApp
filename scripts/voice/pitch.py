"""Pitch path of a syllable (Viterbi over normalised autocorrelation), in semitones from the speaker's own middle."""
import sys,wave,numpy as np
def load(f):
    w=wave.open(f);x=np.frombuffer(w.readframes(w.getnframes()),np.int16).astype(float)/32768;return x,w.getframerate()
def track(x,sr):
    F=90*1.02**np.arange(98);L=np.round(sr/F).astype(int);N=int(.03*sr);H=int(.01*sr);pk=abs(x).max()+1e-9
    fr=[];ts=[]
    for c in range(0,len(x)-N-L.max(),H):
        s=x[c:c+N];l=np.sqrt((s**2).mean())/pk
        if l<.05:
            if len(fr)>8:break
            fr=[];ts=[];continue
        e=(s**2).sum();fr.append([ (s@x[c+k:c+k+N])/np.sqrt(e*(x[c+k:c+k+N]**2).sum()+1e-12) for k in L]);ts.append(c/sr)
    if len(fr)<8:return None
    fr=np.array(fr)+.0012*np.arange(len(F));D=.02*abs(np.arange(98)[:,None]-np.arange(98)[None])
    D[abs(np.arange(98)[:,None]-np.arange(98)[None])>6]=1e9
    sc=fr[0].copy();bk=[]
    for r in fr[1:]:
        m=sc[:,None]-D;bk.append(m.argmax(0));sc=m.max(0)+r
    j=int(sc.argmax());p=[j]
    for b in reversed(bk):j=int(b[j]);p.append(j)
    p=np.array(p[::-1]);ok=fr[np.arange(len(p)),p]>.7
    i=np.flatnonzero(ok)
    if len(i)<6:return None
    return F[p[i[0]:i[-1]+1]],len(fr)*.01
