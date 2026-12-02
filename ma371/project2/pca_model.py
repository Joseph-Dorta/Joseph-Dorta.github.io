"""MA371 browser PCA laboratory. Features are rows; observations are columns."""
import csv,io,json,hashlib
import numpy as np

state={}

def initialize(csv_text):
    rows=list(csv.reader(io.StringIO(csv_text)))
    state.clear()
    state.update(ids=[r[0] for r in rows[1:]],features=rows[0][1:],
                 X=np.array([[float(x) for x in r[1:]] for r in rows[1:]],dtype=float).T)
    if state['X'].shape!=(24,180) or not np.isfinite(state['X']).all():
        raise ValueError('The original 24-feature, 180-survey data are required.')

def require(stage):
    if stage not in state:raise ValueError('Complete the preceding calculation first.')

def prepare(mode='standardized'):
    if mode not in ['standardized','centered']:raise ValueError('Unknown scale choice.')
    X=state['X'];mean=X.mean(axis=1);B=X-mean[:,None]
    sd=X.std(axis=1,ddof=1)
    if np.any(sd<=0):raise ValueError('All features must have positive variance.')
    for key in ['fit','project','recover','compare']:state.pop(key,None)
    scale=sd if mode=='standardized' else np.ones(24)
    Z=B/scale[:,None];S=B@B.T/179;R=Z@Z.T/179
    state['prepared']={'mean':mean,'sd':sd,'scale':scale,'Z':Z,'S':S,'R':R,'mode':mode}
    return {**state['prepared'],'row_means':Z.mean(axis=1),'row_variances':Z.var(axis=1,ddof=1),'shape':list(X.shape)}

def fit():
    require('prepared');p=state['prepared'];U,s,Vt=np.linalg.svd(p['Z'],full_matrices=False)
    for i in range(len(s)):
        anchor=U[1,i] if i==0 else U[np.argmax(abs(U[:,i])),i]
        if anchor<0:U[:,i]*=-1;Vt[i]*=-1
    eig=s*s/179;fractions=eig/eig.sum()
    model_id=hashlib.sha256(p['Z'].tobytes()).hexdigest()[:12]
    state['fit']={'U':U,'singular_values':s,'eigenvalues':eig,'fractions':fractions,
                  'cumulative':np.cumsum(fractions),'model_id':model_id}
    for key in ['project','recover','compare']:state.pop(key,None)
    return state['fit']

def validate_selection(payload):
    k=int(payload.get('k',3));index=int(payload.get('index',32))
    if not 1<=k<=24 or not 0<=index<180:raise ValueError('Choose a listed observation and 1–24 components.')
    return k,index

def project(payload):
    require('fit');k,index=validate_selection(payload)
    Y=state['fit']['U'][:,:k].T@state['prepared']['Z']
    result={'k':k,'index':index,'id':state['ids'][index],'scores':Y,'selected_scores':Y[:,index]}
    state['project']=result;state.pop('recover',None);state.pop('compare',None)
    return result

def recover(payload):
    require('project');k,index=validate_selection(payload);a=state['project']
    if (a['k'],a['index'])!=(k,index):raise ValueError('Calculate scores for the current selection first.')
    p=state['prepared'];U=state['fit']['U'];Zhat=U[:,:k]@a['scores']
    Xhat=p['mean'][:,None]+p['scale'][:,None]*Zhat
    contrib=p['scale'][:,None]*U[:,:k]*a['selected_scores'][None,:]
    result={'k':k,'index':index,'id':a['id'],'reconstructed':Xhat,
            'selected_reconstructed':Xhat[:,index],'selected_original':state['X'][:,index],
            'selected_standardized':p['Z'][:,index],'selected_standardized_recovered':Zhat[:,index],
            'contributions':contrib,'absolute_errors':abs(Xhat[:,index]-state['X'][:,index])}
    state['recover']=result;state.pop('compare',None)
    return result

def compare():
    require('recover');p=state['prepared'];fit=state['fit'];results=[]
    for k in [2,3,6,24]:
        Y=fit['U'][:,:k].T@p['Z'];Xhat=p['mean'][:,None]+p['scale'][:,None]*(fit['U'][:,:k]@Y)
        results.append({'k':k,'variance':float(fit['cumulative'][k-1]),'values':k,
                        'multiplies':48*k,'reconstructed':Xhat,'width_T033':float(Xhat[0,32]),
                        'width_error_T033':float(abs(Xhat[0,32]-state['X'][0,32]))})
    state['compare']={'cases':results};return state['compare']

def export():
    require('compare')
    return {'dataset':'MA371 original 180 road surveys; 24 features','ids':state['ids'],
            'features':state['features'],'original':state['X'],'prepared':state['prepared'],
            'fit':state['fit'],'projection':state['project'],'recovery':state['recover'],
            'comparison':state['compare'],'precision':'Full internal precision; displays rounded only.'}

def dispatch(action,payload):
    if action=='prepare':return prepare(payload.get('mode','standardized'))
    if action=='fit':return fit()
    if action=='project':return project(payload)
    if action=='recover':return recover(payload)
    if action=='compare':return compare()
    if action=='export':return export()
    raise ValueError('Unknown calculation.')

def serial(value):
    if isinstance(value,np.ndarray):return value.tolist()
    if isinstance(value,np.generic):return value.item()
    raise TypeError(type(value).__name__)

def web_dispatch(action,payload_json):
    return json.dumps(dispatch(action,json.loads(payload_json)),default=serial,allow_nan=False)
