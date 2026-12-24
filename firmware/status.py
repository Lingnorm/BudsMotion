# SPDX-License-Identifier: GPL-3.0-only
"""Decode STEP7424's bounded read-only status. No commands to the earbuds."""
from dataclasses import dataclass
TAG=b'LQ21'
PHASE=('未启动','广播启动中','等待 LE','发现服务','枚举特征','枚举描述符','订阅','已订阅','提交喜欢','本轮已停止','连接窗口已过','寻找播放通知配置','订阅播放状态','请求播放进度','核对播放进度','进度已匹配')
PROBLEM=('无','连接或播放条件不符，或任务已过期','蓝牙接口返回错误','系统队列拒绝','发现结果不匹配','完成事件异常','连接改变','蓝牙忙')
BINDING=('尚未确认音频、佩戴或连接状态','音频和 LE 一致','未映射到经典连接','两路编号不同，需核对进度','LE 记录或地址不符','播放状态改变','佩戴或主耳变化','通话状态','音频路由变化')
LIST=('未收到有效通知','与实测列表一致','有喜欢但列表不同','没有喜欢')
PLAY=('还没有进度通知','通知不完整或未加密','未在正常速度播放或格式不符','已收到正常播放进度')
VERIFY=('尚未发起','控制器未就绪或无法请求','已请求，等待回复','播放或时间条件不符','两路进度不符','两路进度相符','未及时收到回复')
@dataclass(frozen=True)
class Report:
    windows:int
    joined:int
    stage:int
    problem:int
    status:int
    notices:int
    capability:int
    lifts:int
    attempts:int
    acks:int
    drops:int
    props:int
    binding:int
    at_lift:int
    retries:int
    timer:int
    play:int
    verify:int
    raised:int
    peak:int
    @classmethod
    def decode(cls,data):
        if len(data)==28 and data[:4]==TAG:
            role,raw=data[24:26]
            w=int.from_bytes(data[26:],'little')
            if (role > 3 or (raw != 0 and not 160 <= raw <= 170) or w > 1023
                    or max((w >> 4) & 7, (w >> 1) & 7, (w >> 7) & 7) > 4):
                raise ValueError("未知的双耳设置")
            data=data[:24]
        if len(data)!=24 or data[:4]!=TAG:raise ValueError("不是 STEP7424 的状态响应")
        r=cls(*data[4:])
        if (r.timer>1 or r.peak>45 or r.stage not in (0,3,4,5,6,8,11,12,13,14) or r.problem>=len(PROBLEM)
            or r.play>=len(PLAY) or r.verify>=len(VERIFY) or r.capability>=len(LIST) or r.binding>=len(BINDING) or r.at_lift>=len(PHASE)):
            raise ValueError("未知的状态版本")
        return r
    def summary(self):
        return '\n'.join((
            f'短时广播 {self.windows} 次，连入 {self.joined} 次，断开 {self.drops} 次。初始化复核 {self.retries} 次。',
            f'最近任务为{PHASE[self.stage]}。{BINDING[self.binding]}。异常为{PROBLEM[self.problem]}。记录状态值 {self.status}，特征属性 {self.props}。',
            f'收到命令列表通知 {self.notices} 次，{LIST[self.capability]}。',
            f'{PLAY[self.play]}。{VERIFY[self.verify]}。仰头过线 {self.raised} 次，仰头峰值估计约 {self.peak}°。',
            f'有效仰头 {self.lifts} 次，最近触发时为{PHASE[self.at_lift]}。尝试提交 {self.attempts} 次，收到成功回执 {self.acks} 次。',
            '计数只代表报告这一侧耳机本次开机以来的累计值，满 256 会归零。回执无法证明播放器已点亮红心。'))
if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('payload', help='24 or 28 bytes of LQ21 payload, in hexadecimal')
    args = parser.parse_args()
    try:
        report = Report.decode(bytes.fromhex(args.payload))
    except ValueError as exc:
        parser.error(str(exc))
    print(report.summary())
