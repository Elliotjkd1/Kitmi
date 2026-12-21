"""Reproduce the Willowbank reference in an isolated output directory."""
from pathlib import Path
import os, sys, subprocess, shutil, platform, argparse

def run(*args):
    print("+", *args, flush=True)
    subprocess.run(args, check=True)

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("target",choices=["core","model","guide","all"],nargs="?",default="all")
    args=ap.parse_args()
    os.chdir(Path(__file__).resolve().parent)
    os.environ.update(PYTHONUTF8="1",OPENBLAS_NUM_THREADS="1",OMP_NUM_THREADS="1",PYTHONDONTWRITEBYTECODE="1")
    if os.environ.get("PYTHONOPTIMIZE") or not __debug__:
        raise SystemExit("Use an unoptimized interpreter so the assertions run.")
    Path("work").mkdir(exist_ok=True)
    py=sys.executable
    for script in ["verify.py","export.py","to_kitmi.py"]:
        run(py,script)
    if args.target in ("all","model"):
        run(py,"cad.py")
    if args.target in ("all","guide"):
        cc=os.getenv("CXX") or shutil.which("g++") or shutil.which("clang++")
        if not cc:
            raise SystemExit("Install a C++17 compiler or set CXX to its executable. The core files are already built.")
        flags=["-O3","-std=c++17","-dynamiclib" if platform.system()=="Darwin" else "-shared"]
        if os.name!="nt":flags+=["-fPIC"]
        else:flags+=["-static-libgcc","-static-libstdc++"]
        run(cc,*flags,"raster.cpp","-o","work/draw.dll" if os.name=="nt" else "work/draw.so")
        run(py,"ill.py")
        run(py,"guide.py")
    for f in Path("out/kit").iterdir():
        reference=Path("../reference") / f.name
        if f.suffix in {".xml",".csv",".ldr"} and reference.exists():
            if f.read_bytes().replace(b"\r\n",b"\n")!=reference.read_bytes().replace(b"\r\n",b"\n"):
                raise SystemExit(f"Reference drift in {f}")
    print("Finished",args.target,"in",Path("out").resolve())

if __name__=="__main__":
    main()
