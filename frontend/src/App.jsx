import { observer } from 'mobx-react'
import './App.scss'
import HeaderPanel from './layout/HeaderPanel'
import ToolbarPanel from './layout/ToolbarPanel'
import MainPanel from './layout/MainPanel'
import PropertiesPanel from './layout/PropertiesPanel'
import {useEffect} from "react";
import Api from "./model/api.js";
import store from "./model/Store.js";

function App() {

 useEffect(() => {
     Api.getStore(1000).then(data => {
       console.log('API response:', data);
       store.setFloorData(data.floor);
       store.setPlanItems(data.planItems);
     }).catch(error => {
       console.error('API error:', error);
     })
     Api.getFloorItemTypes()
       .then(types => store.setFloorItemTypes(types))
       .catch(error => console.error('API error:', error))
 },[])

  return (
   <div className="App">
     <HeaderPanel />
     <div className="content">
       <ToolbarPanel />
       <MainPanel />
       <PropertiesPanel />
     </div>
   </div>
  )
}

const ObservedApp = observer(App)
export default ObservedApp
