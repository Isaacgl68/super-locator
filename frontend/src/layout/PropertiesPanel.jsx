import React, { useState, useEffect } from 'react';
import './PropertiesPanel.scss';
import { Accordion, AccordionSummary, AccordionDetails, TextField } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { observer } from 'mobx-react';
import { store } from '../model';

const PropertiesPanel = () => {
  const [expanded, setExpanded] = useState(['floor', 'selected']);

  useEffect(() => {
    // Initialize the store if floorData is not set
    if (!store.floorData) {
      store.init();
    }
  }, []);

  const handleChange = (panel) => (event, isExpanded) => {
    if (isExpanded) {
      setExpanded([...expanded, panel]);
    } else {
      setExpanded(expanded.filter(item => item !== panel));
    }
  };

  return (
    <div className="properties-panel">
      <div className="properties-header">Properties</div>
      <div className="properties-content">
        <Accordion 
          expanded={expanded.includes('floor')} 
          onChange={handleChange('floor')}
        >
          <AccordionSummary
            expandIcon={<ExpandMoreIcon />}
            aria-controls="floor-content"
            id="floor-header"
          >
            <div className="property-group-title">Floor</div>
          </AccordionSummary>
          <AccordionDetails>
            <div className="property-item">
              <label>Name:</label>
              <TextField 
                size="small" 
                variant="outlined" 
                fullWidth 
                value={store.floorData?.name || ''}
                onChange={(e) => {
                  const updatedData = { ...store.floorData, name: e.target.value };
                  store.setFloorData(updatedData);
                }}
              />
            </div>
            <div className="property-item">
              <label>Width:</label>
              <TextField 
                type="number" 
                size="small" 
                variant="outlined" 
                fullWidth 
                value={store.floorData?.width || 40}
                onChange={(e) => {
                  const updatedData = { ...store.floorData, width: Number(e.target.value) };
                  store.setFloorData(updatedData);
                }}
              />
            </div>
            <div className="property-item">
              <label>Height:</label>
              <TextField 
                type="number" 
                size="small" 
                variant="outlined" 
                fullWidth 
                value={store.floorData?.height || 40}
                onChange={(e) => {
                  const updatedData = { ...store.floorData, height: Number(e.target.value) };
                  store.setFloorData(updatedData);
                }}
              />
            </div>
          </AccordionDetails>
        </Accordion>

        <Accordion 
          expanded={expanded.includes('selected')} 
          onChange={handleChange('selected')}
        >
          <AccordionSummary
            expandIcon={<ExpandMoreIcon />}
            aria-controls="selected-content"
            id="selected-header"
          >
            <div className="property-group-title">Selected</div>
          </AccordionSummary>
          <AccordionDetails>
            <div className="property-group">
              <div className="property-group-title">Dimensions</div>
              <div className="property-item">
                <label>Width:</label>
                <input type="text" value="100%" readOnly />
              </div>
              <div className="property-item">
                <label>Height:</label>
                <input type="text" value="auto" readOnly />
              </div>
            </div>
            <div className="property-group">
              <div className="property-group-title">Appearance</div>
              <div className="property-item">
                <label>Color:</label>
                <input type="text" value="#ffffff" readOnly />
              </div>
            </div>
          </AccordionDetails>
        </Accordion>
      </div>
    </div>
  );
};
const ObservedPropertiesPanel = observer(PropertiesPanel )
export default ObservedPropertiesPanel;
