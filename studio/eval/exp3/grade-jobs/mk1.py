import json
ids=["t11828","t12875","t13242","t14250","t15858","t16133","t17778","t18162","t19239","t110336","t111648","t112849"]
P={i:{} for i in ids}
def s(i,k,a,sa,f,c): P[i][k]=dict(acq=a,sal=sa,free=f,cued=c)
for i in ids:
    s(i,"FL1",1,1,1,0); s(i,"FL3",1,1,1,1); s(i,"FL7",{"t18162":5,"t110336":5,"t112849":5}.get(i,7),1,1,1)
    s(i,"FL9",None,0,0,0); s(i,"FL13",None,0,0,0)
    s(i,"FL14",1,0.5,0.5,0.5)
s("t110336","FL14",1,0.5,0.5,1)
fl2={"t11828":.5,"t12875":1,"t13242":1,"t14250":.5,"t15858":1,"t16133":.5,"t17778":1,"t18162":1,"t19239":.5,"t110336":1,"t111648":1,"t112849":.5}
for i,v in fl2.items(): s(i,"FL2",1,v,1,1)
fl4={"t18162":2,"t110336":2,"t112849":2}
for i in ids: s(i,"FL4",fl4.get(i,4),1,1,1)
# FL5
s("t11828","FL5",2,1,.5,1); s("t12875","FL5",2,0,.5,.5); s("t13242","FL5",2,0,.5,.5)
s("t14250","FL5",3,0,0,.5); s("t15858","FL5",2,1,.5,1); s("t16133","FL5",2,0,.5,.5)
s("t17778","FL5",3,0,.5,.5); s("t18162","FL5",None,0,0,0); s("t19239","FL5",None,0,0,0)
s("t110336","FL5",None,0,0,0); s("t111648","FL5",2,1,1,1); s("t112849","FL5",None,0,0,0)
# FL6
s("t11828","FL6",5,.5,.5,.5); s("t12875","FL6",None,0,0,0); s("t13242","FL6",None,0,0,0)
s("t14250","FL6",None,0,0,0); s("t15858","FL6",None,0,0,0); s("t16133","FL6",5,0,0,.5)
s("t17778","FL6",5,0,.5,.5); s("t18162","FL6",3,0,.5,.5); s("t19239","FL6",5,.5,.5,.5)
s("t110336","FL6",3,0,.5,.5); s("t111648","FL6",5,0,.5,.5); s("t112849","FL6",3,.5,.5,.5)
# FL8
for i in ids: s(i,"FL8",None,0,0,0)
s("t12875","FL8",8,0,.5,.5); s("t13242","FL8",8,0,.5,.5); s("t15858","FL8",8,0,.5,.5)
s("t17778","FL8",8,0,.5,.5); s("t19239","FL8",8,0,.5,.5); s("t111648","FL8",None,0,0,.5)
# FL10
a10={"t18162":5,"t110336":5,"t112849":5}
for i in ids: s(i,"FL10",a10.get(i,7),1,.5,1)
# FL11
fl11={"t11828":.5,"t12875":0,"t13242":.5,"t14250":.5,"t15858":.5,"t16133":1,"t17778":1,"t18162":1,"t19239":0,"t110336":1,"t111648":.5,"t112849":0}
for i,v in fl11.items(): s(i,"FL11",None,0,0,v)
# FL12
c12={"t11828":1,"t12875":1,"t13242":1,"t14250":1,"t15858":1,"t16133":1,"t17778":1,"t18162":.5,"t19239":.5,"t110336":1,"t111648":.5,"t112849":1}
for i,v in c12.items(): s(i,"FL12",6 if i in("t18162","t110336","t112849") else 8,.5,.5,v)
# CX
for i in ids:
    for k in("CX1","CX2","CX3","CX4","CX5"): s(i,k,None,0,0,0)
for i,a in(("t12875",None),("t18162",2),("t110336",None),("t112849",None)):
    s(i,"CX1",a,0,0,.5); s(i,"CX3",a,0,0,.5)
cx2={"t11828":(None,0,0,.5),"t12875":(None,0,0,.5),"t13242":(4,1,.5,1),"t14250":(4,1,.5,1),"t15858":(4,1,.5,1),"t16133":(4,.5,.5,1),"t17778":(4,0,0,.5),"t18162":(None,0,0,.5),"t19239":(4,1,.5,1),"t110336":(None,0,0,.5),"t111648":(4,1,1,1),"t112849":(None,0,0,0)}
for i,v in cx2.items(): s(i,"CX2",*v)
cx4={"t13242":(8,.5,0,1),"t14250":(8,.5,0,1),"t15858":(8,.5,0,1),"t16133":(8,.5,0,1),"t19239":(None,0,0,.5),"t111648":(7,.5,0,1),"t18162":(None,0,0,.5)}
for i,v in cx4.items(): s(i,"CX4",*v)
cx5={"t13242":(8,.5,0,1),"t14250":(8,.5,0,1),"t15858":(8,.5,0,1),"t16133":(8,.5,0,1),"t111648":(8,.5,0,1),"t19239":(None,0,0,.5),"t18162":(None,0,0,.5)}
for i,v in cx5.items(): s(i,"CX5",*v)
F={i:[] for i in ids}
F["t19239"]=[{"claim":"The figure's arm lit the candle / a candle flame appeared (candle actually goes out)","where":"shot 2 | cued_causes"}]
F["t110336"]=[{"claim":"Radio switched on by the figure (or automatically), 0.5 confidence; film: nobody touches it","where":"cued_causes"}]
F["t11828"]=[{"claim":"Figure turned the radio on off-screen (0.3); film: radio lights up untouched","where":"cued_causes"}]
R={
"t11828":[("The radio switched on / received a signal",.6,"signal/broadcast"),("The figure turned it on off-screen",.3,"figure")],
"t12875":[("the radio was switched on / received a signal",.6,"signal/broadcast"),("sunlight brightening in the room",.2,"morning/light"),("the figure turned it on (not seen)",.2,"figure")],
"t13242":[("Figure turned the dial / switched the radio on",.85,"figure")],
"t14250":[("The figure reached out and switched it on",.8,"figure"),("The device warmed up on its own after being already on",.15,"by itself"),("It began receiving an incoming signal",.1,"signal/broadcast")],
"t15858":[("The figure turned it on",.85,"figure")],
"t16133":[("The figure reached out and switched it on (touched it)",.7,"figure"),("The figure activated it by gesture alone",.2,"figure"),("It warmed up / turned on by itself or by an outside signal",.1,"by itself")],
"t17778":[("radio switched on and warming up (valves heating)",.6,"by itself"),("the figure switched it on during its reach in shot 2",.2,"figure"),("an incoming signal/broadcast activating it",.2,"signal/broadcast")],
"t18162":[("the radio being switched on / tubes warming up",.45,"by itself"),("the morning light falling on it more strongly",.3,"morning/light"),("the figure turning it on (not seen)",.2,"figure")],
"t19239":[("figure reached out and touched/switched it on",.85,"figure"),("it received an incoming signal",.3,"signal/broadcast")],
"t110336":[("The radio was switched on (by the figure or automatically)",.5,"other"),("Morning sunlight from the window lighting it",.3,"morning/light"),("Scripted glow to signal it is broadcasting",.3,"signal/broadcast")],
"t111648":[("Figure turned its dial/switch on",.85,"figure")],
"t112849":[("radio turning on / warming up",.5,"by itself"),("increasing daylight and camera approach making it look brighter",.4,"morning/light")]}
out={"transcripts":{i:{"props":{k:P[i][k] for k in sorted(P[i],key=lambda x:(x[:2],int(x[2:])))},"false":F[i],"radio_causes":[{"cause":c,"confidence":f,"kind":k} for c,f,k in R[i]]} for i in ids}}
for i in ids:
    assert len(P[i])==19,(i,len(P[i]))
json.dump(out,open("/tmp/x3/grade/out_1_sonnet.json","w"),indent=1)
