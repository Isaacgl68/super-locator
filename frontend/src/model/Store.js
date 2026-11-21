import { makeObservable, observable, action } from 'mobx';

class Store {

  floorData
  selectedItem
  planItems
  zoomLevel = 1;

  constructor() {
    makeObservable(this, {
      floorData: observable,
      selectedItem: observable,
      planItems: observable,
      zoomLevel: observable,
      setSelectedItem: action,
      setPlanItems: action,
      setPlanItem: action,
      setFloorData: action,
      setZoomLevel: action,
    });

  }

  init() {
    this.setFloorData( {
      id:"",
      name:"",
      width: 0,
      height: 0,
    });
  }

  setFloorData(data) {
    this.floorData = data;
  }
  setSelectedItem(item) {
    this.selectedItem = item;
  }
  setPlanItems(items) {
    this.planItems = items;
  }
  setPlanItem(item) {
    this.planItems = this.planItems.map(i => i.id === item.id ? item : i);
  }
  getZoomLevel() {
    return this.zoomLevel;
  }
  setZoomLevel(level) {
    let _level = level;
    if (level < 0.4) {_level = 0.4}
    if (level > 4) {_level = 4}
    console.log(`setZoomLevel: ${_level}`);
    this.zoomLevel = _level;
  }
}

// Create a singleton instance
const store = new Store();

export default store;