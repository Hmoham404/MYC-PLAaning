import React from 'react';
import {createRoot} from 'react-dom/client';
import './style.css';
function LoadingFailure({error}:{error:Error}){
 return <div className="login"><div className="modal"><h1>Le planning n’a pas pu démarrer</h1><p>Rechargez l’application. Si le problème persiste, transmettez le détail ci-dessous au support.</p><button className="btn primary" onClick={()=>window.location.reload()}>Recharger l’application</button><details style={{marginTop:20}}><summary>Détail de l’erreur</summary><pre style={{whiteSpace:'pre-wrap',fontSize:12}}>{error.message}</pre></details></div></div>;
}
class AppBoundary extends React.Component<{children:React.ReactNode},{error:Error|null}>{
 state:{error:Error|null}={error:null};
 static getDerivedStateFromError(error:Error){return {error}}
 render(){return this.state.error?<LoadingFailure error={this.state.error}/>:this.props.children}
}
const root=createRoot(document.getElementById('root')!);
root.render(<div className="login">Chargement du planning…</div>);
import('./App').then(({default:App})=>root.render(<React.StrictMode><AppBoundary><App/></AppBoundary></React.StrictMode>)).catch(error=>root.render(<LoadingFailure error={error instanceof Error?error:new Error(String(error))}/>));
