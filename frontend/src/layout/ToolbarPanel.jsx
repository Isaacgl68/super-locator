import React from 'react';
import './ToolbarPanel.scss';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import ZoomOutIcon from '@mui/icons-material/ZoomOut';
import { store } from '../model';
import {observer} from "mobx-react";


const ToolbarPanel = () => {
  return (
    <div className="toolbar-panel">
      <div className="toolbar-items-container">
        {/* Toolbar content will go here */}
        <div className="toolbar-item">T</div>
        <div className="toolbar-item">O</div>
        <div className="toolbar-item">O</div>
        <div className="toolbar-item">L</div>
        <div className="toolbar-item">S</div>
      </div>
      <div className="toolbar-zoom-controls">
        <div className="toolbar-item">
          <ZoomInIcon fontSize="small" onClick={()=>store.setZoomLevel(
              store.zoomLevel + 0.1)} />
        </div>
        <div className="toolbar-item">
          <ZoomOutIcon fontSize="small" onClick={()=>store.setZoomLevel(
              store.zoomLevel - 0.1)} />
        </div>
      </div>
    </div>
  );
};
const ObservedToolbarPanel = observer(ToolbarPanel )
export default ObservedToolbarPanel;
