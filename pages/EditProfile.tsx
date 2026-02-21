
import React, { useState, useRef } from 'react';
import { processVehicleImage } from '../services/geminiService';

interface EditProfileProps {
  userData: any;
  onSave: (data: any) => void;
  onBack: () => void;
  onDeleteVehicle?: () => void;
}

const EditProfile: React.FC<EditProfileProps> = ({ userData, onSave, onBack, onDeleteVehicle }) => {
  const [formData, setFormData] = useState({
    name: userData.name || '',
    city: userData.city || '',
    vehicle: (userData.vehicle || '').replace(/\s*-\s*UberX/i, ''),
    licensePlate: userData.licensePlate || '',
    bankAccount: userData.bankAccount || 'XXXXXXX54',
    language: userData.language || 'Português (Brasil)',
    profileImage: userData.profileImage || '',
    vehicleImage: userData.vehicleImage || '',
    tripType: userData.tripType || 'UberX'
  });
  
  const [isSaving, setIsSaving] = useState(false);
  const [isProcessingVehicle, setIsProcessingVehicle] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const vehicleFileInputRef = useRef<HTMLInputElement>(null);

  const resizeImage = (base64Str: string, maxDim: number = 512): Promise<string> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.src = base64Str;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxDim) {
            height *= maxDim / width;
            width = maxDim;
          }
        } else {
          if (height > maxDim) {
            width *= maxDim / height;
            height = maxDim;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'medium';
          ctx.drawImage(img, 0, 0, width, height);
        }
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
    });
  };

  const handleImageClick = () => {
    fileInputRef.current?.click();
  };

  const handleVehicleImageClick = () => {
    if (isProcessingVehicle) return;
    vehicleFileInputRef.current?.click();
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const compressed = await resizeImage(reader.result as string, 400);
        setFormData(prev => ({ ...prev, profileImage: compressed }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleVehicleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setIsProcessingVehicle(true);
      const reader = new FileReader();
      reader.onloadend = async () => {
        const compressed = await resizeImage(reader.result as string, 512);
        const processed = await processVehicleImage(compressed);
        setFormData(prev => ({ ...prev, vehicleImage: processed }));
        setIsProcessingVehicle(false);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = () => {
    if (isSaving || isProcessingVehicle) return;
    setIsSaving(true);
    
    setTimeout(() => {
      onSave(formData);
      setSavedSuccess(true);
      setIsSaving(false);
    }, 400);
  };

  const selectTripType = (type: string) => {
    setFormData(prev => ({ ...prev, tripType: type }));
  };

  const serviceTypes = [
    { id: 'UberX', icon: 'fa-car', label: 'UberX' },
    { id: 'Comfort', icon: 'fa-couch', label: 'Comfort' },
    { id: 'Black', icon: 'fa-crown', label: 'Black' },
    { id: 'Moto', icon: 'fa-motorcycle', label: 'Moto' },
    { id: 'Bicicleta', icon: 'fa-bicycle', label: 'Bicicleta' },
    { id: 'Uber Flash', icon: 'fa-bolt', label: 'Uber Flash' },
  ];

  const hasMultipleVehicles = userData.vehicles && userData.vehicles.length > 1;

  return (
    <div className="h-full bg-white flex flex-col select-none animate-in fade-in slide-in-from-right duration-300 overflow-hidden">
      <div className="pt-10 px-6 pb-4 flex items-center border-b border-gray-100 bg-white z-50">
        <button onClick={onBack} className="p-2 -ml-3 active:opacity-40 transition-opacity">
          <i className="fa-solid fa-arrow-left text-2xl text-black"></i>
        </button>
        <h1 className="flex-1 text-center pr-6 text-[18px] font-black text-black tracking-tight">Editar Perfil</h1>
      </div>

      <div className="flex-1 overflow-y-auto px-6 pt-8 space-y-8 pb-10 scrollbar-hide">
        <div className="flex flex-col items-center">
          <div 
            onClick={handleImageClick}
            className="relative w-32 h-32 rounded-full overflow-hidden border-4 border-gray-100 shadow-md group cursor-pointer active:scale-95 transition-transform"
          >
            <img 
              src={formData.profileImage} 
              alt="Preview" 
              className="w-full h-full object-cover"
              onError={(e) => {
                (e.target as HTMLImageElement).src = "https://picsum.photos/seed/uber/300/300";
              }}
            />
            <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
              <i className="fa-solid fa-camera text-white text-2xl"></i>
            </div>
          </div>
          <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/*" />
          <button onClick={handleImageClick} className="mt-3 text-[13px] font-black text-[#276EF1] uppercase tracking-wider">Alterar foto de perfil</button>
        </div>

        <div className="space-y-4">
          <div className="bg-gray-50 rounded-2xl p-4 border border-transparent focus-within:border-black focus-within:bg-white transition-all shadow-sm">
            <p className="text-[10px] font-black text-gray-400 uppercase mb-1 tracking-widest">Nome Completo</p>
            <input 
              type="text" 
              value={formData.name}
              onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
              className="w-full bg-transparent outline-none font-bold text-[17px] text-black"
            />
          </div>

          <div className="bg-gray-50 rounded-2xl p-4 border border-transparent focus-within:border-black focus-within:bg-white transition-all shadow-sm">
            <p className="text-[10px] font-black text-gray-400 uppercase mb-1 tracking-widest">Cidade</p>
            <input 
              type="text" 
              value={formData.city}
              onChange={(e) => setFormData(prev => ({ ...prev, city: e.target.value }))}
              className="w-full bg-transparent outline-none font-bold text-[17px] text-black"
            />
          </div>

          <div className="pt-4">
            <div className="flex justify-between items-center mb-4 px-1">
              <p className="text-[13px] font-black text-black uppercase tracking-widest">Foto do Veículo</p>
              {isProcessingVehicle && (
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 border-2 border-black/10 border-t-black rounded-full animate-spin"></div>
                  <span className="text-[10px] font-bold text-black uppercase animate-pulse">Processando...</span>
                </div>
              )}
            </div>
            
            <div 
              onClick={handleVehicleImageClick}
              className={`relative w-full h-44 rounded-2xl overflow-hidden border-2 border-dashed transition-all bg-white flex items-center justify-center shadow-sm ${isProcessingVehicle ? 'opacity-50 cursor-wait border-black' : 'border-gray-200 group cursor-pointer active:scale-[0.98]'}`}
            >
              {formData.vehicleImage ? (
                <img 
                  src={formData.vehicleImage} 
                  alt="Vehicle Preview" 
                  className="w-full h-full object-contain p-4"
                />
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <i className="fa-solid fa-car text-gray-300 text-3xl"></i>
                  <span className="text-[11px] font-bold text-gray-400 uppercase">Adicionar foto</span>
                </div>
              )}
              {!isProcessingVehicle && (
                <div className="absolute inset-0 bg-black/30 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <i className="fa-solid fa-camera text-white text-2xl"></i>
                </div>
              )}
            </div>
            <input type="file" ref={vehicleFileInputRef} onChange={handleVehicleFileChange} className="hidden" accept="image/*" />
            <button 
              onClick={handleVehicleImageClick} 
              disabled={isProcessingVehicle}
              className="mt-3 text-[13px] font-black text-[#276EF1] uppercase tracking-wider block mx-auto disabled:opacity-30"
            >
              Alterar foto do veículo
            </button>
          </div>

          <div className="bg-gray-50 rounded-2xl p-4 border border-transparent focus-within:border-black focus-within:bg-white transition-all shadow-sm">
            <p className="text-[10px] font-black text-gray-400 uppercase mb-1 tracking-widest">Modelo do Veículo</p>
            <input 
              type="text" 
              value={formData.vehicle}
              onChange={(e) => setFormData(prev => ({ ...prev, vehicle: e.target.value }))}
              className="w-full bg-transparent outline-none font-bold text-[17px] text-black"
            />
          </div>

          <div className="bg-gray-50 rounded-2xl p-4 border border-transparent focus-within:border-black focus-within:bg-white transition-all shadow-sm">
            <p className="text-[10px] font-black text-gray-400 uppercase mb-1 tracking-widest">Placa</p>
            <input 
              type="text" 
              value={formData.licensePlate}
              onChange={(e) => setFormData(prev => ({ ...prev, licensePlate: e.target.value.toUpperCase() }))}
              className="w-full bg-transparent outline-none font-bold text-[17px] text-black"
              placeholder="ABC1D23"
            />
          </div>

          <div className="bg-gray-50 rounded-2xl p-4 border border-transparent focus-within:border-black focus-within:bg-white transition-all shadow-sm">
            <p className="text-[10px] font-black text-gray-400 uppercase mb-1 tracking-widest">Conta bancária (final)</p>
            <input 
              type="text" 
              value={formData.bankAccount}
              onChange={(e) => setFormData(prev => ({ ...prev, bankAccount: e.target.value }))}
              className="w-full bg-transparent outline-none font-bold text-[17px] text-black"
              placeholder="XXXXXXX54"
            />
          </div>

          <div className="space-y-3 pt-4 pb-6">
            <p className="text-[13px] font-black text-black uppercase tracking-widest px-1">Tipo de Serviço</p>
            <div className="grid grid-cols-2 gap-3">
              {serviceTypes.map((type) => (
                <button 
                  key={type.id}
                  type="button"
                  onClick={() => selectTripType(type.id)}
                  className={`flex flex-col items-center justify-center p-5 rounded-2xl border-2 transition-all active:scale-95 ${
                    formData.tripType === type.id ? 'bg-black text-white border-black shadow-lg scale-[1.02]' : 'bg-white text-gray-400 border-gray-100'
                  }`}
                >
                  <i className={`fa-solid ${type.icon} text-xl mb-1`}></i>
                  <span className="font-bold text-[14px]">{type.label}</span>
                </button>
              ))}
            </div>
          </div>

          {hasMultipleVehicles && (
            <div className="pt-4 pb-12 flex justify-center">
              <button 
                onClick={onDeleteVehicle}
                className="flex items-center gap-2 text-red-600 font-bold text-[15px] uppercase tracking-wider active:opacity-50 transition-opacity"
              >
                <i className="fa-solid fa-trash-can text-sm"></i>
                Excluir este veículo
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="p-6 bg-white border-t border-gray-100 z-[100] shadow-[0_-10px_20px_rgba(0,0,0,0.03)]">
        <button 
          onClick={handleSave}
          disabled={isSaving || savedSuccess || isProcessingVehicle}
          className={`w-full py-5 rounded-2xl text-[20px] font-black shadow-xl active:scale-[0.98] transition-all flex items-center justify-center gap-3 ${
            savedSuccess ? 'bg-green-600 text-white' : (isSaving || isProcessingVehicle) ? 'bg-gray-800 text-gray-400' : 'bg-black text-white'
          }`}
        >
          {(isSaving || isProcessingVehicle) ? (
            <div className="w-6 h-6 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
          ) : savedSuccess ? (
            <><i className="fa-solid fa-check"></i><span>Salvo com sucesso!</span></>
          ) : (
            <>
              <i className="fa-solid fa-floppy-disk"></i>
              <span>Salvar Alterações</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export default EditProfile;
