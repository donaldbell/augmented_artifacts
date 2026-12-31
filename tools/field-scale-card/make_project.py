"""Packs files/red.stl, black.stl and white.stl into one three-part PrusaSlicer project, with the MK4S and PLA settings
in slicer.config. Filaments are numbered in the order they print: 1 red, 2 black, 3 white, with a swap before 2 and 3.

  python3 make_project.py     writes files/field-scale-card-mk4s-pla.3mf
"""
import struct, zipfile, os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
def load(p):
    b = open(p, "rb").read(); n = struct.unpack("<I", b[80:84])[0]; ids, tris = {}, []
    for i in range(n):
        v = struct.unpack("<9f", b[96 + i * 50:132 + i * 50])
        tris.append([ids.setdefault(tuple(round(c, 5) + 0.0 for c in v[k:k + 3]), len(ids)) for k in (0, 3, 6)])
    return list(ids), tris
H = '<?xml version="1.0" encoding="UTF-8"?>\n'
def pack(name, parts, config):
    V, T, vols = [], [], []
    for part, ext in parts:
        v, t = load(f"files/{part}.stl"); o, a = len(V), len(T); V += v; T += [[i + o for i in q] for q in t]
        vols.append(f'<volume firstid="{a}" lastid="{len(T) - 1}"><metadata type="volume" key="name" value="{part}"/><metadata type="volume" key="volume_type" value="ModelPart"/><metadata type="volume" key="extruder" value="{ext}"/></volume>')
    model = (H + '<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:slic3rpe="http://schemas.slic3r.org/3mf/2017/06"><metadata name="slic3rpe:Version3mf">1</metadata><resources><object id="1" type="model"><mesh><vertices>'
      + "".join('<vertex x="%g" y="%g" z="%g"/>' % p for p in V) + "</vertices><triangles>" + "".join('<triangle v1="%d" v2="%d" v3="%d"/>' % tuple(t) for t in T)
      + '</triangles></mesh></object></resources><build><item objectid="1" transform="1 0 0 0 1 0 0 0 1 82.2 78.01 0" printable="1"/></build></model>')
    with zipfile.ZipFile(name + ".3mf", "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", H + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>')
        z.writestr("_rels/.rels", H + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>')
        z.writestr("3D/3dmodel.model", model)
        z.writestr("Metadata/Slic3r_PE_model.config", H + f'<config><object id="1" instances_count="1"><metadata type="object" key="name" value="{name}"/>' + "".join(vols) + "</object></config>")
        z.write(config, "Metadata/Slic3r_PE.config")
pack("files/field-scale-card-mk4s-pla", [("red", 1), ("black", 2), ("white", 3)], "slicer.config")
