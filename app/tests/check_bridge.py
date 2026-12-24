# SPDX-License-Identifier: GPL-3.0-only
"""Mac-only WKWebView integration test for the settings window.
Compiles an isolated application with a memory-only sensor, a temporary backup
fixture and no IOBluetooth framework. Does not touch the installed app.
"""
from pathlib import Path
import plistlib, shutil, subprocess, tempfile

project = Path(__file__).resolve().parents[1]
mock = r"""
final class BudsSensor {
    var onData: (([String:Any]) -> Void)?
    var current=[0,0,2,2,0]
    let deviceKey: String? = String(repeating: "a",count:64)
    let canArchive = true
    var writes=0
    func start() { fatalError("measurement outside test") }
    func stop() {}
    func inspect() { emit(false) }
    func emit(_ written:Bool) {
        onData?(["type":"device","build":"STEP7424","both":true,"coupled":true,
                 "ambient":Array(current.prefix(4)),"upRaw":current[4],"written":written])
    }
    func writePreset(_ values:[Int],expected:[Int]) {
        precondition(expected==current)
        let old=BudsSnapshot(build:"STEP7424",coupled:true,ambient:Array(current.prefix(4)),both:true,upRaw:current[4])
        let msg=BudsPoseCodec.preset(values,expected:expected,current:old)!
        let indices=[8,0,1,2,3,4,5,6,7,8,9,10,5]
        let i=indices[writes]
        let low = [0,0,2,2]
        precondition(values == low+[i==5 ? 0:160+i])
        precondition(Array(msg[3...11]).map(Int.init) == [130]+low+[85,33,current[4],160+i])
        writes+=1
        current=values
        emit(true)
    }
}
"""
driver = r"""
(() => {
 const initial=window.receiveMotion, seq=[8,0,1,2,3,4,5,6,7,8,9,10,5];
 let i=0;
 const el=id=>document.getElementById(id);
 const must=(ok,why)=>{if(!ok)throw Error(why)};
 function go(pkt){
    if(pkt.type==='settings'){
       const u=el('upRange');
       u.value='18';u.dispatchEvent(new Event('input'));
       el('sync').click();
       return;
    }
    if(pkt.type!=='device')return;
    must(!pkt.error,pkt.error);
    must(pkt.written===(i>0),'wrong readback');
    must(el('currentU').textContent===((i?seq[i-1]:5)+10)+'.0°','angle');
    must(el('currentP').textContent==='7.5°','nod');
    must(el('currentY').textContent==='12.0°','turn');
    if(i===seq.length){send('testOK');return}
    if(i===12){i++;el('restoreDevice').click();return}
    if(i===0){
        must(el('targetP').value==='1'&&el('targetY').value==='0'&&el('targetU').value==='8','independent edit');
    } else {
        el('targetU').value=String(seq[i]);
        el('targetU').dispatchEvent(new Event('change'));
    }
    must(!el('commit').disabled,'disabled commit');
    i++;
    el('commit').click();
 }
 window.receiveMotion=pkt=>{
    try{initial(pkt);go(pkt)}
    catch(err){send('testFailed',{reason:String(err)})}
 };
})();
"""
def run():
    app_source=(project/'main.swift').read_text()
    code=(project/'BudsSensor.swift').read_text().split('final class BudsSensor:')[0].replace('import IOBluetooth','')
    assert 'IOBluetooth' not in code+mock
    src = project / 'build/Buds Motion.app/Contents/Resources/ui'
    if not src.is_dir():
        raise SystemExit('Build the app first with ./app/build.sh')
    with tempfile.TemporaryDirectory(dir=project/'build') as folder:
        tmp=Path(folder)
        app=tmp/'MotionFixture.app'
        info=app/'Contents'
        program=info/'MacOS/MotionFixture'
        program.parent.mkdir(parents=True)
        ui=info/'Resources/ui'
        for resource in src.rglob('*'):
            if resource.is_file() and resource.name != '.DS_Store':
                assert resource.read_bytes() == (project/'ui'/resource.relative_to(src)).read_bytes(), resource
        shutil.copytree(src,ui)
        with (ui/'app.js').open('a') as f:
            f.write('\n'+driver)
        plist={'CFBundleIdentifier':'io.github.lingnorm.BudsMotion.fixture','CFBundleExecutable':'MotionFixture',
               'CFBundlePackageType':'APPL','CFBundleName':'MotionFixture','LSUIElement':True}
        (info/'Info.plist').write_bytes(plistlib.dumps(plist))
        main=app_source.replace('window.makeKeyAndOrderFront(nil)','window.orderOut(nil)').replace('NSApp.activate(ignoringOtherApps:true)','')
        main=main.replace('app.setActivationPolicy(delegate.testing ? .accessory : .regular)','app.setActivationPolicy(.accessory)')
        main=main.replace('archive = PresetArchive()', 'archive = PresetArchive(root:Bundle.main.bundleURL.deletingLastPathComponent().appendingPathComponent("test-presets"))')
        assert 'archive = PresetArchive(root:' in main
        main=main.replace('switch cmd {','''switch cmd {
        case "testFailed": print(obj["reason"] ?? "unknown"); exit(2)
        case "testOK":
            precondition(sensor.writes==13)
            print("PASS WKWebView -> Swift -> codec -> WKWebView. Independent 18 deg, 11 choices and restore. All 13 packets in memory.")
            exit(0)''')
        main=main[:main.index('        case "bluetooth":')]+'        default:break\n'+main[main.index('        }\n    }\n    func windowWillClose'):]
        assert 'defaults.set(' not in main and 'testOK' in main
        (tmp/'main.swift').write_text(main)
        (tmp/'Fixture.swift').write_text(code+'\n'+mock)
        subprocess.run(['swiftc','-swift-version','5',str(tmp/'main.swift'),str(tmp/'Fixture.swift'),
                        str(project/'Preset.swift'),'-framework','WebKit','-framework','Cocoa','-o',str(program)],check=True)
        subprocess.run(['codesign','--force','--sign','-','--timestamp=none',str(app)],check=True)
        subprocess.run([str(program)],check=True,timeout=24)
if __name__=='__main__':
    run()
