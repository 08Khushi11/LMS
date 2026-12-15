"""Export the existing TQM workbooks into structured data for PPT appendices."""
import json
from pathlib import Path
from openpyxl import load_workbook

ROOT=Path(__file__).resolve().parent.parent
DOCS=ROOT/'docs'
OUT=ROOT/'.presentation-build'/'workbook_appendix_data.json'

def cells(ws, first, last, c1, c2):
    return [[ws.cell(r,c).value for c in range(c1,c2+1)] for r in range(first,last+1)]

sw=load_workbook(DOCS/'LMS_Stakeholder_Register_and_Traceability.xlsx',data_only=False)
voc_ws=sw['Stakeholder VOC Matrix']; reg_ws=sw['Live Stakeholder Register']; data_ws=sw['Live Project Data']
voc=[r for r in cells(voc_ws,5,20,1,11)]
stakeholders=cells(reg_ws,5,15,1,9)
roles=[]
for r in range(20,27):
    role=reg_ws.cell(r,1).value
    count=sum(1 for row in stakeholders if row[2]==role)
    roles.append([role,count,count/len(stakeholders) if stakeholders else 0])
project={'books':cells(data_ws,6,18,1,8),'transactions':cells(data_ws,23,32,1,8),
         'members':cells(data_ws,37,46,1,6),'fines':cells(data_ws,51,53,1,7),
         'reservations':cells(data_ws,58,60,1,5),'institutions':cells(data_ws,65,67,1,7),
         'branches':cells(data_ws,72,76,1,4)}
project['kpis']=[['Total Book Titles',len(project['books'])],
 ['Total Physical Copies',sum(int(r[6] or 0) for r in project['books'])],
 ['Available Copies',sum(int(r[7] or 0) for r in project['books'])],
 ['Currently Issued (Active)',sum(1 for r in project['transactions'] if r[7] in ('Issued','Overdue'))],
 ['Overdue Books',sum(1 for r in project['transactions'] if r[7]=='Overdue')],
 ['Returned Transactions',sum(1 for r in project['transactions'] if r[7]=='Returned')],
 ['Registered Members',len(project['members'])]]
sw.close()

fw=load_workbook(DOCS/'LMS_FMEA_Analysis.xlsx',data_only=False); fws=fw['FMEA Register']; fmea=[]
for row in cells(fws,6,22,1,20):
    if not row[0]: continue
    s,o,d=[int(row[i]) for i in (6,8,10)]; rs,ro,rd=[int(row[i]) for i in (14,15,16)]
    rpn=s*o*d; revised=rs*ro*rd
    fmea.append({'values':row,'rpn':rpn,'revised_rpn':revised,'reduction':(rpn-revised)/rpn if rpn else 0})
fw.close()

hw=load_workbook(DOCS/'LMS_House_of_Quality_HOQ.xlsx',data_only=False); hws=hw['House of Quality (HOQ)']
tech=[str(hws.cell(17,c).value).split(': ',1)[1] for c in range(4,16)]
roof=[[hws.cell(r,3).value]+[hws.cell(r,c).value for c in range(4,16)] for r in range(5,17)]
importance_total=sum(int(hws.cell(r,3).value or 0) for r in range(18,30)); vocs=[]
for r in range(18,30):
    imp=int(hws.cell(r,3).value or 0); relationships=[int(hws.cell(r,c).value or 0) for c in range(4,16)]
    baseline=float(hws.cell(r,17).value or 0); current=float(hws.cell(r,18).value or 0)
    vocs.append({'id':hws.cell(r,1).value,'need':hws.cell(r,2).value,'importance':imp,
      'relationships':relationships,'relative_weight':imp/importance_total if importance_total else 0,
      'baseline':baseline,'current':current,'improvement':current/baseline if baseline else 0})
absolute=[sum(v['importance']*v['relationships'][i] for v in vocs) for i in range(12)]
total=sum(absolute); ranks=[sorted(absolute,reverse=True).index(v)+1 for v in absolute]
priorities=[]
for i in range(12): priorities.append({'code':f'TR{i+1}','requirement':tech[i],'absolute':absolute[i],
 'relative':absolute[i]/total if total else 0,'rank':ranks[i],'direction':hws.cell(33,i+4).value,
 'target':hws.cell(34,i+4).value})
hw.close()

payload={'stakeholder':{'voc':voc,'register':stakeholders,'role_summary':roles,'project':project},
         'fmea':{'rows':fmea},'hoq':{'tech':tech,'roof':roof,'vocs':vocs,'priorities':priorities}}
OUT.parent.mkdir(parents=True,exist_ok=True)
OUT.write_text(json.dumps(payload,ensure_ascii=False,default=str),encoding='utf-8')
print(f'Exported {len(voc)} VOC rows, {len(stakeholders)} stakeholders, {len(fmea)} FMEA rows, 12 HOQ VOCs and 12 priorities')
